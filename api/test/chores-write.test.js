import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { addDays, startOfDay } from "../src/dates.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const OWNER = "chores-api-owner";
const MEMBER = "chores-api-member";
const OUTSIDER = "chores-api-outsider";
const NOW = new Date("2026-12-05T10:00:00Z"); // a Saturday
const ZONE = "Europe/Bucharest";

let server;
let baseUrl;
const tokens = {};

before(async () => {
  for (const uid of [OWNER, MEMBER, OUTSIDER]) {
    await createTestUser(PID, {
      uid,
      displayName: uid,
      email: `${uid}@example.com`,
    });
    tokens[uid] = await idTokenFor(uid);
  }
  server = createApp({
    logRequests: false,
    firebaseProjectId: PID,
    now: () => NOW,
  }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  baseUrl = `http://localhost:${server.address().port}`;
  for (const uid of [OWNER, MEMBER, OUTSIDER]) {
    await call("PUT", "/api/me", { uid }); // locale ro
  }
});

after(async () => {
  server.close();
  await closeDb();
});

// text(), not json(): a 204 has no body.
async function call(method, path, { uid = MEMBER, body } = {}) {
  const headers = uid ? { Authorization: `Bearer ${tokens[uid]}` } : {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    location: response.headers.get("location"),
    body: text ? JSON.parse(text) : null,
  };
}

const householdRef = (id) => getDb(PID).collection("households").doc(id);

// A household of OWNER with MEMBER, and the given rooms, chores and completions (records with `id`).
async function seed(id, { rooms = [], chores = [], completions = [] } = {}) {
  const ref = householdRef(id);
  await ref.set({
    name: id,
    timezone: ZONE,
    ownerId: OWNER,
    members: {
      [OWNER]: { name: "Owner", role: "owner" },
      [MEMBER]: { name: "Member", role: "member" },
    },
    memberIds: [OWNER, MEMBER],
  });
  const batch = getDb(PID).batch();
  for (const [name, list] of Object.entries({ rooms, chores, completions })) {
    for (const { id: docId, ...data } of list) {
      batch.set(ref.collection(name).doc(docId), data);
    }
  }
  await batch.commit();
  return `/api/households/${id}`;
}

const day = (offset) => startOfDay(addDays("2026-12-05", offset), ZONE);
const FRIDGE = { type: "fridge", name: "Frigiderul mare" };
const kitchen = (appliances = [], choreCount = 0) => ({
  id: "kitchen",
  name: "Bucătărie",
  type: "kitchen",
  appliances,
  choreCount,
});
// A 30-day chore of the kitchen, due in 5 days.
const chore = (key) => ({
  id: `kitchen--${key}`,
  title: key,
  room: { id: "kitchen", name: "Bucătărie" },
  appliance: null,
  recurrence: { type: "elastic", everyDays: 30 },
  nextDueAt: day(5),
  lastDoneAt: null,
});
const ELASTIC = { type: "elastic", everyDays: 14 };
const choresOf = async (path) =>
  (await call("GET", `${path}/chores?roomId=kitchen`)).body;
const choreCountOf = async (path) =>
  (await call("GET", `${path}/rooms/kitchen`)).body.choreCount;

test("POST /chores by a member creates the chore with every default, due today", async () => {
  const path = await seed("chores-api-create", {
    rooms: [kitchen([], 1)],
    chores: [chore("wipe")],
  });

  const created = await call("POST", `${path}/chores`, {
    body: {
      title: "  Water the plants ",
      roomId: "kitchen",
      recurrence: ELASTIC,
    },
  });

  assert.equal(created.status, 201);
  const { id, ...rest } = created.body;
  assert.equal(created.location, `${path}/chores/${id}`);
  assert.deepEqual(rest, {
    title: "Water the plants",
    action: null,
    room: { id: "kitchen", name: "Bucătărie" },
    appliance: null,
    recurrence: ELASTIC,
    minutes: 15,
    effort: 2,
    importance: 2,
    notify: "digest",
    assignee: null,
    lastDoneAt: null,
    nextDueAt: day(0).toISOString(),
    due: "today",
  });
  const listed = await choresOf(path);
  assert.deepEqual(
    listed.find((item) => item.id === id),
    created.body,
  );
  assert.equal(await choreCountOf(path), listed.length);
  assert.equal(listed.length, 2);
});

test("a chore of an appliance copies the stored room and appliance names and starts on dueOn", async () => {
  const path = await seed("chores-api-appliance", {
    rooms: [kitchen([FRIDGE])],
  });

  const created = await call("POST", `${path}/chores`, {
    body: {
      title: "Defrost",
      roomId: "kitchen",
      recurrence: { type: "elastic", everyDays: 90 },
      applianceType: "fridge",
      assignee: OWNER,
      dueOn: "2026-12-08",
    },
  });

  assert.equal(created.status, 201);
  assert.deepEqual(created.body.room, { id: "kitchen", name: "Bucătărie" });
  assert.deepEqual(created.body.appliance, FRIDGE);
  assert.equal(created.body.assignee, OWNER);
  assert.equal(created.body.nextDueAt, day(3).toISOString());
  assert.equal(created.body.due, "upcoming");
});

test("a one-off chore is stored with its recurrence and is due today", async () => {
  const path = await seed("chores-api-once", { rooms: [kitchen()] });

  const created = await call("POST", `${path}/chores`, {
    body: {
      title: "Hang the curtains",
      roomId: "kitchen",
      recurrence: { type: "once", everyDays: 3 },
    },
  });

  assert.equal(created.status, 201);
  const [stored] = await choresOf(path);
  assert.deepEqual(stored.recurrence, { type: "once" });
  assert.equal(stored.due, "today");
});

test("a fixed chore is stored with the server's since, its first rule day, and is due then", async () => {
  const path = await seed("chores-api-fixed", { rooms: [kitchen()] });

  const created = await call("POST", `${path}/chores`, {
    body: {
      title: "Take out the recycling",
      roomId: "kitchen",
      recurrence: {
        type: "fixed",
        rule: "FREQ=WEEKLY;BYDAY=MO",
        since: "2020-01-01",
      },
    },
  });

  assert.equal(created.status, 201);
  const recurrence = {
    type: "fixed",
    rule: "FREQ=WEEKLY;BYDAY=MO",
    since: "2026-12-07", // the Monday after Saturday NOW
  };
  assert.deepEqual(created.body.recurrence, recurrence);
  assert.equal(created.body.nextDueAt, day(2).toISOString());
  assert.equal(created.body.due, "upcoming");
  const stored = await householdRef("chores-api-fixed")
    .collection("chores")
    .doc(created.body.id)
    .get();
  assert.deepEqual(stored.data().recurrence, recurrence);
  assert.equal(
    stored.data().nextDueAt.toDate().toISOString(),
    day(2).toISOString(),
  );
});

test("invalid chore data or references answer 400 naming the fields and write nothing", async () => {
  const path = await seed("chores-api-invalid", {
    rooms: [kitchen([], 1)],
    chores: [chore("wipe")],
  });

  const invalid = await call("POST", `${path}/chores`, {
    body: { title: "", minutes: 0 },
  });
  assert.equal(invalid.status, 400);
  assert.deepEqual(Object.keys(invalid.body.fields).sort(), [
    "minutes",
    "recurrence",
    "roomId",
    "title",
  ]);

  const valid = { title: "X", roomId: "kitchen", recurrence: ELASTIC };
  const references = [
    [{ roomId: "chores-api-nope" }, "roomId"],
    [{ applianceType: "fridge" }, "applianceType"], // the kitchen has no fridge
  ];
  for (const [changes, field] of references) {
    const response = await call("POST", `${path}/chores`, {
      body: { ...valid, ...changes },
    });
    assert.equal(response.status, 400, field);
    assert.deepEqual(Object.keys(response.body.fields), [field]);
  }
  assert.equal((await call("GET", `${path}/chores`)).body.length, 1);
  assert.equal(await choreCountOf(path), 1);
});

test("DELETE /chores/:choreId deletes the chore, keeps its completions and recounts the room", async () => {
  const id = "chores-api-delete";
  const path = await seed(id, {
    rooms: [kitchen([], 2)],
    chores: [chore("wipe"), chore("mop")],
    completions: [{ id: "done-1", choreId: "kitchen--wipe" }],
  });

  const deleted = await call("DELETE", `${path}/chores/kitchen--wipe`);

  assert.equal(deleted.status, 204);
  assert.deepEqual(
    (await choresOf(path)).map((item) => item.id),
    ["kitchen--mop"],
  );
  assert.equal(await choreCountOf(path), 1);
  const completions = await householdRef(id).collection("completions").get();
  assert.equal(completions.size, 1);
  for (const choreId of ["kitchen--wipe", "bad.id"]) {
    const response = await call("DELETE", `${path}/chores/${choreId}`);
    assert.equal(response.status, 404, choreId);
    assert.equal(response.body.error, "Chore not found");
  }
});

test("a household at 400 chores refuses a new chore, room or appliance with 409", async () => {
  const id = "chores-api-cap";
  const chores = Array.from({ length: 400 }, (_, index) =>
    chore(`chore-${index}`),
  );
  const path = await seed(id, { rooms: [kitchen([], 400)], chores });
  const choreCount = async () =>
    (await householdRef(id).collection("chores").count().get()).data().count;

  const refused = [
    [`${path}/chores`, { title: "X", roomId: "kitchen", recurrence: ELASTIC }],
    [`${path}/rooms`, { type: "kitchen" }],
    [`${path}/rooms/kitchen/appliances`, { type: "fridge" }],
  ];
  for (const [target, body] of refused) {
    const response = await call("POST", target, { body });
    assert.equal(response.status, 409, target);
    assert.equal(response.body.error, "A household has at most 400 chores");
  }
  assert.equal(await choreCount(), 400);
  assert.deepEqual((await call("GET", `${path}/rooms`)).body, [
    kitchen([], 400),
  ]);
});

test("chore writes answer 401 without a token and 403 to a non-member, and change nothing", async () => {
  const path = await seed("chores-api-access", {
    rooms: [kitchen([], 1)],
    chores: [chore("wipe")],
  });
  const body = { title: "X", roomId: "kitchen", recurrence: ELASTIC };

  assert.equal(
    (await call("POST", `${path}/chores`, { body, uid: null })).status,
    401,
  );
  for (const [method, target] of [
    ["POST", `${path}/chores`],
    ["DELETE", `${path}/chores/kitchen--wipe`],
  ]) {
    const response = await call(method, target, { body, uid: OUTSIDER });
    assert.equal(response.status, 403, method);
  }
  assert.equal((await choresOf(path)).length, 1);
  assert.equal(await choreCountOf(path), 1);
});

const bathroom = (choreCount = 0) => ({
  id: "bathroom",
  name: "Baie",
  type: "bathroom",
  appliances: [],
  choreCount,
});
const WEEKLY_MONDAY = {
  type: "fixed",
  rule: "FREQ=WEEKLY;BYDAY=MO",
  since: "2026-12-07",
};
const listedChore = async (path, choreId) =>
  (await call("GET", `${path}/chores`)).body.find(
    (item) => item.id === choreId,
  );

test("PATCH /chores/:choreId changes only the given fields and answers the chore as listed", async () => {
  const path = await seed("chores-api-patch", {
    rooms: [kitchen([], 1)],
    chores: [{ ...chore("wipe"), minutes: 15, assignee: OWNER }],
  });

  const patched = await call("PATCH", `${path}/chores/kitchen--wipe`, {
    body: { minutes: 30, nextDueAt: "2020-01-01" },
  });

  assert.equal(patched.status, 200);
  assert.deepEqual(patched.body, await listedChore(path, "kitchen--wipe"));
  assert.equal(patched.body.minutes, 30);
  assert.equal(patched.body.assignee, OWNER);
  assert.equal(patched.body.nextDueAt, day(5).toISOString());
  assert.equal(patched.body.due, "upcoming");
});

test("an invalid or empty chore patch answers 400 naming the fields and writes nothing", async () => {
  const path = await seed("chores-api-patch-invalid", {
    rooms: [kitchen([], 1)],
    chores: [chore("wipe")],
  });
  const before = await choresOf(path);

  const invalid = await call("PATCH", `${path}/chores/kitchen--wipe`, {
    body: { title: "", effort: 9 },
  });
  assert.equal(invalid.status, 400);
  assert.deepEqual(Object.keys(invalid.body.fields).sort(), [
    "effort",
    "title",
  ]);
  const empty = await call("PATCH", `${path}/chores/kitchen--wipe`, {
    body: {},
  });
  assert.equal(empty.status, 400);
  assert.deepEqual(Object.keys(empty.body.fields), ["body"]);
  assert.deepEqual(await choresOf(path), before);
});

test("dueOn moves a fixed chore to its first rule day from then, and any other chore to that day", async () => {
  const path = await seed("chores-api-patch-due", {
    rooms: [kitchen([], 2)],
    chores: [
      { ...chore("bins"), recurrence: WEEKLY_MONDAY, nextDueAt: day(2) },
      chore("wipe"),
    ],
  });

  const fixed = await call("PATCH", `${path}/chores/kitchen--bins`, {
    body: { dueOn: "2026-12-09" }, // a Wednesday
  });
  assert.equal(fixed.status, 200);
  assert.deepEqual(fixed.body.recurrence, {
    ...WEEKLY_MONDAY,
    since: "2026-12-14",
  });
  assert.equal(fixed.body.nextDueAt, day(9).toISOString());
  assert.deepEqual(fixed.body, await listedChore(path, "kitchen--bins"));

  const elastic = await call("PATCH", `${path}/chores/kitchen--wipe`, {
    body: { dueOn: "2026-12-08" },
  });
  assert.equal(elastic.status, 200);
  assert.equal(elastic.body.nextDueAt, day(3).toISOString());

  const past = await call("PATCH", `${path}/chores/kitchen--wipe`, {
    body: { dueOn: "2026-12-04" },
  });
  assert.equal(past.status, 400);
  assert.deepEqual(Object.keys(past.body.fields), ["dueOn"]);
});

test("a new recurrence reschedules from history; the same recurrence resent changes nothing", async () => {
  const path = await seed("chores-api-patch-recurrence", {
    rooms: [kitchen([], 3)],
    chores: [
      { ...chore("wipe"), lastDoneAt: day(-10), nextDueAt: day(20) },
      { ...chore("bins"), recurrence: WEEKLY_MONDAY, nextDueAt: day(2) },
      // Postponed to the Monday after next.
      { ...chore("paper"), recurrence: WEEKLY_MONDAY, nextDueAt: day(9) },
    ],
  });
  const patch = (key, recurrence) =>
    call("PATCH", `${path}/chores/kitchen--${key}`, { body: { recurrence } });

  const elastic = await patch("wipe", { type: "elastic", everyDays: 7 });
  assert.equal(elastic.status, 200);
  assert.equal(elastic.body.nextDueAt, day(-3).toISOString());
  assert.equal(elastic.body.due, "overdue");
  assert.deepEqual(elastic.body, await listedChore(path, "kitchen--wipe"));

  const rule = await patch("bins", {
    type: "fixed",
    rule: "FREQ=WEEKLY;BYDAY=TU",
  });
  assert.equal(rule.status, 200);
  assert.deepEqual(rule.body.recurrence, {
    type: "fixed",
    rule: "FREQ=WEEKLY;BYDAY=TU",
    since: "2026-12-08",
  });
  assert.equal(rule.body.nextDueAt, day(3).toISOString());
  assert.deepEqual(rule.body, await listedChore(path, "kitchen--bins"));

  const same = await patch("paper", { ...WEEKLY_MONDAY, since: "2020-01-01" });
  assert.equal(same.status, 200);
  assert.deepEqual(same.body.recurrence, WEEKLY_MONDAY);
  assert.equal(same.body.nextDueAt, day(9).toISOString());
});

test("a moved chore keeps its ID, copies the new room, drops its appliance and recounts both rooms", async () => {
  const id = "chores-api-patch-move";
  const path = await seed(id, {
    rooms: [kitchen([FRIDGE], 2), bathroom(1)],
    chores: [
      { ...chore("fridge"), appliance: FRIDGE },
      chore("wipe"),
      { ...chore("mop"), id: "bathroom--mop", room: { id: "bathroom" } },
      // An orphan: its room is gone.
      { ...chore("dust"), id: "gone--dust", room: { id: "gone", name: "X" } },
    ],
  });
  const target = `${path}/chores/kitchen--fridge`;

  for (const [body, field] of [
    [{ roomId: "chores-api-nope" }, "roomId"],
    [{ roomId: "bathroom", applianceType: "fridge" }, "applianceType"],
  ]) {
    const refused = await call("PATCH", target, { body });
    assert.equal(refused.status, 400, field);
    assert.deepEqual(Object.keys(refused.body.fields), [field]);
  }
  assert.deepEqual(
    (await listedChore(path, "kitchen--fridge")).appliance,
    FRIDGE,
  );

  const moved = await call("PATCH", target, { body: { roomId: "bathroom" } });

  assert.equal(moved.status, 200);
  assert.equal(moved.body.id, "kitchen--fridge");
  assert.deepEqual(moved.body.room, { id: "bathroom", name: "Baie" });
  assert.equal(moved.body.appliance, null);
  assert.deepEqual(moved.body, await listedChore(path, "kitchen--fridge"));
  const countOf = async (roomId) =>
    (await call("GET", `${path}/rooms/${roomId}`)).body.choreCount;
  const listedIn = async (roomId) =>
    (await call("GET", `${path}/chores?roomId=${roomId}`)).body.length;
  assert.equal(await countOf("kitchen"), 1);
  assert.equal(await countOf("bathroom"), 2);
  assert.equal(await listedIn("kitchen"), 1);
  assert.equal(await listedIn("bathroom"), 2);

  const orphan = await call("PATCH", `${path}/chores/gone--dust`, {
    body: { roomId: "kitchen" },
  });
  assert.equal(orphan.status, 200);
  assert.equal(await countOf("kitchen"), 2);
  assert.equal(await countOf("bathroom"), 2);
});

test("a chore patch refuses a non-member assignee and answers 404 for an unknown or malformed chore", async () => {
  const path = await seed("chores-api-patch-refs", {
    rooms: [kitchen([], 1)],
    chores: [chore("wipe")],
  });

  const assignee = await call("PATCH", `${path}/chores/kitchen--wipe`, {
    body: { assignee: OUTSIDER },
  });
  assert.equal(assignee.status, 400);
  assert.deepEqual(Object.keys(assignee.body.fields), ["assignee"]);
  for (const choreId of ["kitchen--nope", "bad.id"]) {
    const response = await call("PATCH", `${path}/chores/${choreId}`, {
      body: { minutes: 30 },
    });
    assert.equal(response.status, 404, choreId);
    assert.equal(response.body.error, "Chore not found");
  }
});

test("a chore patch answers 401 without a token and 403 to a non-member, and changes nothing", async () => {
  const path = await seed("chores-api-patch-access", {
    rooms: [kitchen([], 1)],
    chores: [chore("wipe")],
  });
  const before = await choresOf(path);
  const target = `${path}/chores/kitchen--wipe`;
  const body = { minutes: 30 };

  assert.equal((await call("PATCH", target, { body, uid: null })).status, 401);
  assert.equal(
    (await call("PATCH", target, { body, uid: OUTSIDER })).status,
    403,
  );
  assert.deepEqual(await choresOf(path), before);
});
