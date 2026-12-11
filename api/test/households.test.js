import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { Timestamp } from "firebase-admin/firestore";
import { createApp } from "../src/app.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// The emulator's default project, where the tokens are valid; IDs and uids of this file only (TEST-4).
const PROJECT_ID = PID;
const HOUSEHOLD = "read-api-h1";
const MEMBER = "read-api-member";
const OUTSIDER = "read-api-outsider";
// A member of two households, of a third that left them out, and of a deleted one (R1, R2).
const MULTI = "read-api-multi";
const MULTI_HOMES = ["read-api-m1", "read-api-m2", "read-api-m3"];
// 2026-12-10T22:30Z is already 11 December in Auckland (UTC+13), but still the 10th in UTC.
const NOW = new Date("2026-12-10T22:30:00Z");

const servers = [];
let baseUrl;
let memberToken;
let outsiderToken;
let multiToken;

async function startApp(options) {
  const server = createApp({ logRequests: false, ...options }).listen(0); // port 0: the system picks a free port
  servers.push(server);
  await once(server, "listening");
  return `http://localhost:${server.address().port}/api/households`;
}

const at = (iso) => Timestamp.fromDate(new Date(iso));

function chore(title, roomId, nextDueAt) {
  return {
    title,
    action: "wipe",
    room: { id: roomId, name: roomId },
    appliance: null,
    recurrence: { every: 1, unit: "week" },
    minutes: 10,
    effort: 1,
    importance: 1,
    notify: true,
    assignee: null,
    lastDoneAt: null,
    nextDueAt,
  };
}

before(async () => {
  const household = getDb(PROJECT_ID).collection("households").doc(HOUSEHOLD);
  await household.set({
    name: "Home",
    timezone: "Pacific/Auckland",
    ownerId: MEMBER,
    members: [{ uid: MEMBER, name: "Ana", role: "owner" }],
    memberIds: [MEMBER],
  });
  await household
    .collection("rooms")
    .doc("kitchen")
    .set({
      name: "Kitchen",
      type: "kitchen",
      appliances: ["oven"],
      choreCount: 3,
    });
  await household.collection("rooms").doc("bath").set({
    name: "Bathroom",
    type: "bathroom",
  });
  const chores = household.collection("chores");
  await chores.doc("c-never").set(chore("Never", "bath", null));
  await chores
    .doc("c-upcoming")
    .set(chore("Upcoming", "kitchen", at("2026-12-12T10:00:00Z")));
  await chores
    .doc("c-overdue")
    .set(chore("Overdue", "kitchen", at("2026-12-10T10:00:00Z"))); // 10 Dec 23:00 local
  await chores
    .doc("c-today")
    .set(chore("Today", "bath", at("2026-12-10T20:00:00Z"))); // 11 Dec 09:00 local
  const db = getDb(PROJECT_ID);
  const homes = [
    { name: "Flat", role: "member", memberIds: [MEMBER, MULTI] },
    { name: "Cabin", role: "owner", memberIds: [MULTI] },
    { name: "Former", role: "member", memberIds: [MEMBER] }, // no longer lists MULTI
  ];
  for (const [index, { name, role, memberIds }] of homes.entries()) {
    await db
      .collection("households")
      .doc(MULTI_HOMES[index])
      .set({
        name,
        timezone: "Europe/Bucharest",
        ownerId: MEMBER,
        members: { [MULTI]: { name: "Multi", role } },
        memberIds,
      });
  }
  // Out of name and creation order, with a deleted household in the middle.
  await db
    .collection("users")
    .doc(MULTI)
    .set({
      displayName: "Multi",
      email: "multi@example.com",
      locale: "ro",
      householdIds: [
        MULTI_HOMES[1],
        "read-api-deleted",
        ...MULTI_HOMES.filter((_, i) => i !== 1),
      ],
    });
  await db.collection("users").doc(OUTSIDER).delete();
  for (const uid of [MEMBER, OUTSIDER, MULTI]) {
    await createTestUser(PROJECT_ID, {
      uid,
      displayName: uid,
      email: `${uid}@example.com`,
    });
  }
  memberToken = await idTokenFor(MEMBER);
  outsiderToken = await idTokenFor(OUTSIDER);
  multiToken = await idTokenFor(MULTI);
  baseUrl = await startApp({ firebaseProjectId: PROJECT_ID, now: () => NOW });
});

after(async () => {
  for (const server of servers) {
    server.close();
  }
  await closeDb();
});

const get = async (path, token = memberToken) => {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const response = await fetch(`${baseUrl}${path}`, { headers });
  return { status: response.status, body: await response.json() };
};

const ids = (chores) => chores.map((item) => item.id);

test("the household route returns its fields without memberIds", async () => {
  const { status, body } = await get(`/${HOUSEHOLD}`);

  assert.equal(status, 200);
  assert.deepEqual(body, {
    id: HOUSEHOLD,
    name: "Home",
    timezone: "Pacific/Auckland",
    ownerId: MEMBER,
    members: [{ uid: MEMBER, name: "Ana", role: "owner" }],
  });
});

test("the household routes answer 401 without a token and 403 to a user who is not a member", async () => {
  for (const path of [`/${HOUSEHOLD}`, "/nope"]) {
    const { status, body } = await get(path, null);
    assert.equal(status, 401, path);
    assert.ok(body.error, path);
  }
  for (const path of [`/${HOUSEHOLD}`, `/${HOUSEHOLD}/chores`]) {
    const { status, body } = await get(path, outsiderToken);
    assert.equal(status, 403, path);
    assert.ok(body.error, path);
  }
});

test("the rooms are listed in name order, with defaults, and one room is read by id", async () => {
  const list = await get(`/${HOUSEHOLD}/rooms`);
  const room = await get(`/${HOUSEHOLD}/rooms/kitchen`);

  assert.deepEqual(list.body, [
    {
      id: "bath",
      name: "Bathroom",
      type: "bathroom",
      appliances: [],
      choreCount: 0,
    },
    {
      id: "kitchen",
      name: "Kitchen",
      type: "kitchen",
      appliances: ["oven"],
      choreCount: 3,
    },
  ]);
  assert.deepEqual(room.body, list.body[1]);
});

test("the chores are sorted by nextDueAt, never-due last, with ISO dates", async () => {
  const { body } = await get(`/${HOUSEHOLD}/chores`);

  assert.deepEqual(ids(body), [
    "c-overdue",
    "c-today",
    "c-upcoming",
    "c-never",
  ]);
  assert.equal(body[0].nextDueAt, "2026-12-10T10:00:00.000Z");
  assert.equal(body[3].nextDueAt, null);
  assert.equal(body[0].lastDoneAt, null);
});

test("every chore carries its due state, and null when it was never scheduled", async () => {
  const { body } = await get(`/${HOUSEHOLD}/chores`);

  assert.deepEqual(
    body.map((chore) => [chore.id, chore.due]),
    [
      ["c-overdue", "overdue"],
      ["c-today", "today"],
      ["c-upcoming", "upcoming"],
      ["c-never", null],
    ],
  );
});

test("roomId keeps only the chores of that room", async () => {
  const { body } = await get(`/${HOUSEHOLD}/chores?roomId=bath`);

  assert.deepEqual(ids(body), ["c-today", "c-never"]);
});

test("due filters by the calendar day of the household time zone", async () => {
  for (const [due, expected] of [
    ["overdue", ["c-overdue"]],
    ["today", ["c-today"]],
    ["upcoming", ["c-upcoming"]],
  ]) {
    const { body } = await get(`/${HOUSEHOLD}/chores?due=${due}`);
    assert.deepEqual(ids(body), expected, due);
  }
});

test("unknown or malformed ids answer 404 and a bad due answers 400, all before any read", async () => {
  for (const path of [
    "/nope",
    "/nope/rooms",
    "/nope/rooms/kitchen",
    "/nope/chores",
    `/${HOUSEHOLD}/rooms/nope`,
    `/${HOUSEHOLD}/rooms/a%2Fb`,
    "/a%2Fb",
  ]) {
    const { status, body } = await get(path);
    assert.equal(status, 404, path);
    assert.ok(body.error, path);
  }
  for (const query of ["due=soon", "due=", "due=today&due=overdue"]) {
    const { status, body } = await get(`/${HOUSEHOLD}/chores?${query}`);
    assert.equal(status, 400, query);
    assert.ok(body.fields.due, query);
  }
});

test("GET /api/households lists the caller's households with names and roles, in profile order (R1)", async () => {
  const { status, body } = await get("", multiToken);

  assert.equal(status, 200);
  assert.deepEqual(body, [
    { id: MULTI_HOMES[1], name: "Cabin", role: "owner" },
    { id: MULTI_HOMES[0], name: "Flat", role: "member" },
  ]);
});

test("GET /api/households skips deleted households and ones that no longer list the caller, and answers 404 without a profile (R2)", async () => {
  const { body } = await get("", multiToken);
  const listed = body.map((item) => item.id);
  assert.ok(!listed.includes("read-api-deleted"));
  assert.ok(!listed.includes(MULTI_HOMES[2]));

  const missing = await get("", outsiderToken);
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error, "Profile not found");
});

test("the household route reads through the injected store", async () => {
  const fake = {
    getMemberHousehold: async (id) => ({
      household: {
        id,
        name: "Fake",
        timezone: "UTC",
        ownerId: "u",
        members: [],
      },
      isMember: true,
    }),
  };
  const url = await startApp({
    firebaseProjectId: PROJECT_ID,
    householdStore: fake,
  });

  const response = await fetch(`${url}/any`, {
    headers: { Authorization: `Bearer ${memberToken}` },
  });

  assert.equal(response.status, 200);
  assert.equal((await response.json()).name, "Fake");
});
