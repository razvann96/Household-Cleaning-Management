import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { Timestamp } from "firebase-admin/firestore";
import { createApp } from "../src/app.js";
import { closeDb, getDb } from "../src/db/firestore.js";

// A project of its own, so no other test sees these documents (TEST-4, DATA-7).
// The emulator in single-project mode writes a "Multiple projectIds" warning to firestore-debug.log; not a failure.
const PROJECT_ID = "demo-read-api";
const HOUSEHOLD = "h1";
// 2026-12-10T22:30Z is already 11 December in Auckland (UTC+13), but still the 10th in UTC.
const NOW = new Date("2026-12-10T22:30:00Z");

const servers = [];
let baseUrl;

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
    ownerId: "u1",
    members: [{ uid: "u1", name: "Ana", role: "owner" }],
    memberIds: ["u1"],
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
  baseUrl = await startApp({ firebaseProjectId: PROJECT_ID, now: () => NOW });
});

after(async () => {
  for (const server of servers) {
    server.close();
  }
  await closeDb();
});

const get = async (path) => {
  const response = await fetch(`${baseUrl}${path}`);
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
    ownerId: "u1",
    members: [{ uid: "u1", name: "Ana", role: "owner" }],
  });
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

test("the household route works with a fake store and no Firestore project", async () => {
  const fake = {
    getHousehold: async (id) => ({
      id,
      name: "Fake",
      timezone: "UTC",
      ownerId: "u",
      members: [],
    }),
  };
  const url = await startApp({ householdStore: fake });

  const response = await fetch(`${url}/any`);

  assert.equal(response.status, 200);
  assert.equal((await response.json()).name, "Fake");
});
