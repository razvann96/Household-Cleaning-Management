import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { splitMinutes } from "../src/completions.js";
import { addDays, startOfDay } from "../src/dates.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const OWNER = "room-completions-owner";
const MEMBER = "room-completions-member";
const OUTSIDER = "room-completions-outsider";
const NOW = new Date("2026-12-05T10:00:00Z"); // 12:00 in Bucharest, Saturday 5 December
const ZONE = "Europe/Bucharest";
const TODAY = "2026-12-05";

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
});

after(async () => {
  server.close();
  await closeDb();
});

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
const day = (offset) => startOfDay(addDays(TODAY, offset), ZONE);
const iso = (offset) => day(offset).toISOString();
const KITCHEN = { id: "kitchen", name: "Kitchen" };
const BATH = { id: "bath", name: "Bath" };

// A chore of the kitchen, due today; `fields` override the defaults.
const chore = (fields = {}) => ({
  id: "wipe",
  title: "Wipe the counter",
  room: KITCHEN,
  appliance: null,
  action: null,
  recurrence: { type: "elastic", everyDays: 14 },
  minutes: 20,
  effort: 2,
  importance: 2,
  notify: "digest",
  assignee: null,
  nextDueAt: day(0),
  lastDoneAt: null,
  ...fields,
});

// A household of OWNER with MEMBER, the rooms kitchen and bath, and the given chores (records with
// `id`); returns the household's path.
async function seed(id, chores) {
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
  for (const { id: roomId, name } of [KITCHEN, BATH]) {
    await ref
      .collection("rooms")
      .doc(roomId)
      .set({
        name,
        type: roomId,
        appliances: [],
        choreCount: chores.filter((item) => item.room.id === roomId).length,
      });
  }
  for (const { id: choreId, ...data } of chores) {
    await ref.collection("chores").doc(choreId).set(data);
  }
  return `/api/households/${id}`;
}

const completeRoom = (path, body, { room = "kitchen", ...options } = {}) =>
  call("POST", `${path}/rooms/${room}/completions`, { body, ...options });
const entries = (status, ...ids) => ids.map((id) => ({ id, status }));
const storedChore = async (householdId, choreId) =>
  (
    await householdRef(householdId).collection("chores").doc(choreId).get()
  ).data();
const completionCount = async (householdId) =>
  (await householdRef(householdId).collection("completions").get()).size;
const monthMinutes = async (householdId) =>
  (
    await householdRef(householdId).collection("stats").doc("2026-12").get()
  ).get("minutes");
const twoChores = () => [
  chore({ id: "sink", title: "Clean the sink", minutes: 10 }),
  chore({ id: "floor", title: "Mop the floor", minutes: 20 }),
];

test("splitMinutes splits a total by weight into integers that add up to it", () => {
  const cases = [
    [45, [10, 20], [15, 30]],
    [2, [10, 10, 10, 10], [1, 1, 0, 0]],
    [7, [10, 20, 30], [1, 2, 4]], // the leftover minute goes to a later chore
    [5, [0, 0], [3, 2]],
    [30, [], []],
  ];
  for (const [total, weights, expected] of cases) {
    const shares = splitMinutes(total, weights);
    assert.deepEqual(shares, expected, `${total} over ${weights}`);
    if (weights.length > 0) {
      assert.equal(
        shares.reduce((a, b) => a + b, 0),
        total,
      );
    }
  }
});

test("POST /rooms/:roomId/completions with done chores records each one with its own minutes and moves their schedules", async () => {
  const id = "room-completions-done";
  const path = await seed(id, twoChores());

  const created = await completeRoom(path, {
    chores: entries("done", "sink", "floor"),
  });

  assert.equal(created.status, 201);
  assert.equal(created.location, null);
  assert.deepEqual(
    created.body.completions.map(({ id: completionId, by, minutes }) => ({
      completionId,
      by,
      minutes,
    })),
    [
      {
        completionId: `sink--${TODAY}`,
        by: { uid: MEMBER, name: "Member" },
        minutes: 10,
      },
      {
        completionId: `floor--${TODAY}`,
        by: { uid: MEMBER, name: "Member" },
        minutes: 20,
      },
    ],
  );
  for (const item of created.body.chores) {
    assert.equal(item.lastDoneAt, NOW.toISOString(), item.id);
    assert.equal(item.nextDueAt, iso(14), item.id);
    assert.equal(item.due, "upcoming", item.id);
  }
  assert.deepEqual(created.body.skipped, []);
  assert.equal(
    (await storedChore(id, "floor")).nextDueAt.toDate().toISOString(),
    iso(14),
  );
  assert.deepEqual(await monthMinutes(id), { [MEMBER]: 30 });
});

test("POST /rooms/:roomId/completions with a skipped chore moves nextDueAt from today, keeps lastDoneAt and counts no minutes", async () => {
  const id = "room-completions-skipped";
  const path = await seed(id, [
    chore({
      recurrence: { type: "elastic", everyDays: 7 },
      lastDoneAt: day(-7),
    }),
  ]);

  const created = await completeRoom(path, {
    chores: entries("skipped", "wipe"),
    minutes: 30,
  });

  assert.equal(created.status, 201);
  assert.equal(created.body.completions[0].status, "skipped");
  assert.equal(created.body.completions[0].minutes, 0);
  assert.equal(created.body.chores[0].nextDueAt, iso(7));
  assert.equal(created.body.chores[0].lastDoneAt, iso(-7));
  assert.equal(await monthMinutes(id), undefined);
});

test("POST /rooms/:roomId/completions with a minutes total splits it over the done chores by their minutes", async () => {
  const id = "room-completions-split";
  const path = await seed(id, twoChores());

  const created = await completeRoom(path, {
    chores: entries("done", "sink", "floor"),
    minutes: 45,
  });

  assert.equal(created.status, 201);
  assert.deepEqual(
    created.body.completions.map(({ minutes }) => minutes),
    [15, 30],
  );
  assert.deepEqual(await monthMinutes(id), { [MEMBER]: 45 });
});

test("POST /rooms/:roomId/completions skips chores already completed today and answers 200 when none is left", async () => {
  const id = "room-completions-again";
  const path = await seed(id, twoChores());
  const single = await call("POST", `${path}/chores/sink/completions`, {
    body: { status: "done" },
  });
  assert.equal(single.status, 201);

  const created = await completeRoom(path, {
    chores: entries("done", "sink", "floor"),
    minutes: 30,
  });

  assert.equal(created.status, 201);
  assert.deepEqual(
    created.body.completions.map(({ id: completionId, minutes }) => ({
      completionId,
      minutes,
    })),
    [{ completionId: `floor--${TODAY}`, minutes: 30 }],
  );
  assert.deepEqual(created.body.skipped, ["sink"]);
  const sink = (
    await householdRef(id).collection("completions").doc(`sink--${TODAY}`).get()
  ).data();
  assert.equal(sink.minutes, 10);
  assert.equal(
    (await storedChore(id, "sink")).lastDoneAt.toDate().toISOString(),
    NOW.toISOString(),
  );

  const again = await completeRoom(path, {
    chores: entries("skipped", "sink", "floor"),
  });

  assert.equal(again.status, 200);
  assert.deepEqual(again.body, {
    completions: [],
    chores: [],
    skipped: ["sink", "floor"],
  });
  assert.equal(await completionCount(id), 2);
  assert.deepEqual(await monthMinutes(id), { [MEMBER]: 40 });
});

test("a room completion is undone by DELETE /chores/:choreId/completions/:completionId", async () => {
  const id = "room-completions-undo";
  const path = await seed(id, [chore()]);
  const created = await completeRoom(path, {
    chores: entries("done", "wipe"),
  });
  assert.equal(created.status, 201);

  const undone = await call(
    "DELETE",
    `${path}/chores/wipe/completions/${created.body.completions[0].id}`,
  );

  assert.equal(undone.status, 204);
  const stored = await storedChore(id, "wipe");
  assert.equal(stored.lastDoneAt, null);
  assert.equal(stored.nextDueAt.toDate().toISOString(), iso(0));
  assert.equal(await completionCount(id), 0);
  assert.deepEqual(await monthMinutes(id), { [MEMBER]: 0 });
});

test("POST /rooms/:roomId/completions refuses an invalid body with 400 and writes nothing", async () => {
  const id = "room-completions-invalid";
  const path = await seed(id, [chore()]);
  const valid = entries("done", "wipe");

  const bodies = [
    [{}, "chores"],
    [{ chores: [] }, "chores"],
    [{ chores: [...valid, ...valid] }, "chores"],
    [{ chores: [null] }, "chores"],
    [{ chores: entries("done", "wipe/x") }, "chores"],
    [{ chores: entries("partial", "wipe") }, "chores"],
    [{ chores: valid, minutes: 601 }, "minutes"],
  ];
  for (const [body, field] of bodies) {
    const refused = await completeRoom(path, body);
    assert.equal(refused.status, 400, JSON.stringify(body));
    assert.ok(refused.body.fields[field], JSON.stringify(body));
  }
  assert.equal(await completionCount(id), 0);
});

test("POST /rooms/:roomId/completions decides the room by the chore's stored room, refusing the whole list for a foreign or unknown chore", async () => {
  const id = "room-completions-room";
  const path = await seed(id, [
    chore(),
    chore({ id: "kitchen--x", room: BATH }), // the prefix says kitchen, the chore is in the bath
    chore({ id: "bath--y", room: KITCHEN }), // moved from the bath to the kitchen
  ]);

  for (const ids of [
    ["kitchen--x"],
    ["wipe", "kitchen--x"],
    ["wipe", "unknown"],
  ]) {
    const refused = await completeRoom(path, {
      chores: entries("done", ...ids),
    });
    assert.equal(refused.status, 400, ids.join());
    assert.ok(refused.body.fields.chores, ids.join());
  }
  assert.equal(await completionCount(id), 0);

  const moved = await completeRoom(path, {
    chores: entries("done", "bath--y"),
  });
  assert.equal(moved.status, 201);
});

test("POST /rooms/:roomId/completions refuses an unknown room, a missing token and an outsider and writes nothing", async () => {
  const id = "room-completions-refused";
  const path = await seed(id, [chore()]);
  const body = { chores: entries("done", "wipe") };

  const unknown = await completeRoom(path, body, { room: "attic" });
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.error, "Room not found");
  assert.equal((await completeRoom(path, body, { uid: null })).status, 401);
  assert.equal((await completeRoom(path, body, { uid: OUTSIDER })).status, 403);
  assert.equal(await completionCount(id), 0);
});
