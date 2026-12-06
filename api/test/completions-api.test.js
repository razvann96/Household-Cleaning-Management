import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { addDays, startOfDay } from "../src/dates.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const OWNER = "completions-api-owner";
const MEMBER = "completions-api-member";
const OUTSIDER = "completions-api-outsider";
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

// A chore of the kitchen, due today; `fields` override the defaults.
const chore = (fields = {}) => ({
  id: "wipe",
  title: "Wipe the counter",
  room: { id: "kitchen", name: "Kitchen" },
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

// A household of OWNER with MEMBER and the given chores (records with `id`); returns its chore path.
async function seed(id, chores = [chore()]) {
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
  for (const { id: choreId, ...data } of chores) {
    await ref.collection("chores").doc(choreId).set(data);
  }
  return `/api/households/${id}/chores`;
}

const complete = (path, body, options = {}) =>
  call("POST", `${path}/completions`, { body, ...options });
const storedChore = async (householdId, choreId = "wipe") =>
  (
    await householdRef(householdId).collection("chores").doc(choreId).get()
  ).data();
const completionCount = async (householdId) =>
  (await householdRef(householdId).collection("completions").get()).size;
const monthMinutes = async (householdId) =>
  (
    await householdRef(householdId).collection("stats").doc("2026-12").get()
  ).get("minutes");

test("POST /completions with done records the completion, moves the schedule and counts the minutes", async () => {
  const path = await seed("completions-api-done");

  const created = await complete(`${path}/wipe`, { status: "done" });

  assert.equal(created.status, 201);
  const id = `wipe--${TODAY}`;
  assert.equal(created.location, `${path}/wipe/completions/${id}`);
  assert.deepEqual(created.body.completion, {
    id,
    chore: { id: "wipe", title: "Wipe the counter" },
    room: { id: "kitchen", name: "Kitchen" },
    by: { uid: MEMBER, name: "Member" },
    status: "done",
    doneAt: NOW.toISOString(),
    minutes: 20,
  });
  assert.equal(created.body.chore.lastDoneAt, NOW.toISOString());
  assert.equal(created.body.chore.nextDueAt, iso(14));
  assert.equal(created.body.chore.due, "upcoming");
  const stored = (
    await householdRef("completions-api-done")
      .collection("completions")
      .doc(id)
      .get()
  ).data();
  assert.equal(stored.previous.lastDoneAt, null);
  assert.equal(stored.previous.nextDueAt.toDate().toISOString(), iso(0));
  assert.equal(
    stored.applied.lastDoneAt.toDate().toISOString(),
    NOW.toISOString(),
  );
  assert.equal(stored.applied.nextDueAt.toDate().toISOString(), iso(14));
  assert.deepEqual(await monthMinutes("completions-api-done"), {
    [MEMBER]: 20,
  });
});

test("POST /completions with partial gives half the minutes and moves the schedule as done", async () => {
  const path = await seed("completions-api-partial", [chore({ minutes: 30 })]);

  const created = await complete(`${path}/wipe`, { status: "partial" });

  assert.equal(created.status, 201);
  assert.equal(created.body.completion.minutes, 15);
  assert.equal(created.body.chore.lastDoneAt, NOW.toISOString());
  assert.equal(created.body.chore.nextDueAt, iso(14));
});

test("POST /completions with skipped moves nextDueAt from today and keeps lastDoneAt", async () => {
  const path = await seed("completions-api-skipped", [
    chore({
      recurrence: { type: "elastic", everyDays: 7 },
      lastDoneAt: day(-7),
    }),
  ]);

  const created = await complete(`${path}/wipe`, { status: "skipped" });

  assert.equal(created.status, 201);
  assert.equal(created.body.completion.minutes, 0);
  assert.equal(created.body.chore.nextDueAt, iso(7));
  assert.equal(created.body.chore.lastDoneAt, iso(-7));
});

test("POST /completions with postponed and no until moves nextDueAt to tomorrow", async () => {
  const path = await seed("completions-api-postponed");

  const created = await complete(`${path}/wipe`, { status: "postponed" });

  assert.equal(created.status, 201);
  assert.equal(created.body.completion.minutes, 0);
  assert.equal(created.body.chore.nextDueAt, iso(1));
  assert.equal(created.body.chore.lastDoneAt, null);
});

test("POST /completions with postponed and an until of today, the past or over 30 days returns 400 and writes nothing", async () => {
  const path = await seed("completions-api-until");

  for (const until of [TODAY, addDays(TODAY, -1), addDays(TODAY, 31)]) {
    const refused = await complete(`${path}/wipe`, {
      status: "postponed",
      until,
    });
    assert.equal(refused.status, 400, until);
    assert.ok(refused.body.fields.until, until);
  }
  assert.equal(await completionCount("completions-api-until"), 0);
  assert.equal(
    (await storedChore("completions-api-until")).nextDueAt
      .toDate()
      .toISOString(),
    iso(0),
  );
});

test("POST /completions on yesterday stores local noon of that day and schedules from it", async () => {
  const path = await seed("completions-api-yesterday");

  const created = await complete(`${path}/wipe`, {
    status: "done",
    on: addDays(TODAY, -1),
  });

  assert.equal(created.status, 201);
  assert.equal(created.body.completion.doneAt, "2026-12-04T10:00:00.000Z"); // 12:00 EET
  assert.equal(created.body.chore.nextDueAt, iso(13));
});

test("POST /completions on tomorrow or 8 days back returns 400 and writes nothing", async () => {
  const path = await seed("completions-api-on");

  for (const on of [addDays(TODAY, 1), addDays(TODAY, -8)]) {
    const refused = await complete(`${path}/wipe`, { status: "done", on });
    assert.equal(refused.status, 400, on);
    assert.ok(refused.body.fields.on, on);
  }
  assert.equal(await completionCount("completions-api-on"), 0);
});

test("POST /completions for a day before lastDoneAt only records the completion", async () => {
  const lastDoneAt = new Date(day(-1).getTime() + 9 * 60 * 60 * 1000);
  const path = await seed("completions-api-late", [
    chore({ lastDoneAt, nextDueAt: day(13) }),
  ]);

  const created = await complete(`${path}/wipe`, {
    status: "done",
    on: addDays(TODAY, -3),
  });

  assert.equal(created.status, 201);
  assert.equal(created.body.chore.lastDoneAt, lastDoneAt.toISOString());
  assert.equal(created.body.chore.nextDueAt, iso(13));
  const stored = await storedChore("completions-api-late");
  assert.equal(
    stored.lastDoneAt.toDate().toISOString(),
    lastDoneAt.toISOString(),
  );
  assert.equal(stored.nextDueAt.toDate().toISOString(), iso(13));
  const recorded = (
    await householdRef("completions-api-late")
      .collection("completions")
      .doc(`wipe--${addDays(TODAY, -3)}`)
      .get()
  ).data();
  assert.deepEqual(recorded.applied, {});
});

test("a second POST /completions for the same chore and day returns 409 and changes nothing", async () => {
  const path = await seed("completions-api-twice");
  const first = await complete(`${path}/wipe`, { status: "done" });
  assert.equal(first.status, 201);

  const second = await complete(
    `${path}/wipe`,
    { status: "partial", minutes: 5 },
    { uid: OWNER },
  );

  assert.equal(second.status, 409);
  const stored = (
    await householdRef("completions-api-twice")
      .collection("completions")
      .doc(`wipe--${TODAY}`)
      .get()
  ).data();
  assert.equal(stored.status, "done");
  assert.equal(stored.by.uid, MEMBER);
  assert.equal(
    (await storedChore("completions-api-twice")).nextDueAt
      .toDate()
      .toISOString(),
    iso(14),
  );
  assert.deepEqual(await monthMinutes("completions-api-twice"), {
    [MEMBER]: 20,
  });
});

test("POST /completions stores the given minutes and refuses minutes out of range or not integers", async () => {
  const path = await seed("completions-api-minutes");

  for (const minutes of [601, "x"]) {
    const refused = await complete(`${path}/wipe`, {
      status: "done",
      minutes,
    });
    assert.equal(refused.status, 400, String(minutes));
    assert.ok(refused.body.fields.minutes, String(minutes));
  }
  const created = await complete(`${path}/wipe`, {
    status: "done",
    minutes: 45,
  });

  assert.equal(created.status, 201);
  assert.equal(created.body.completion.minutes, 45);
});

test("POST /completions on a one-off chore leaves it never due again", async () => {
  const once = { type: "once" };
  const path = await seed("completions-api-once", [
    chore({ id: "due", recurrence: once }),
    chore({ id: "never", recurrence: once, nextDueAt: null }),
  ]);

  for (const choreId of ["due", "never"]) {
    const created = await complete(`${path}/${choreId}`, { status: "done" });
    assert.equal(created.status, 201, choreId);
    assert.equal(created.body.chore.nextDueAt, null, choreId);
    assert.equal(created.body.chore.due, null, choreId);
  }
});

test("POST /completions refuses an unknown status, chore, missing token and outsider and writes nothing", async () => {
  const path = await seed("completions-api-refused");

  const badStatus = await complete(`${path}/wipe`, { status: "finished" });
  assert.equal(badStatus.status, 400);
  assert.ok(badStatus.body.fields.status);
  assert.equal(
    (await complete(`${path}/missing`, { status: "done" })).status,
    404,
  );
  assert.equal(
    (await complete(`${path}/wipe`, { status: "done" }, { uid: null })).status,
    401,
  );
  assert.equal(
    (await complete(`${path}/wipe`, { status: "done" }, { uid: OUTSIDER }))
      .status,
    403,
  );
  assert.equal(await completionCount("completions-api-refused"), 0);
});

// Undo: `path` is a chore's path; OWNER by default, so the caller differs from the completion's author.
const undo = (path, id, options = {}) =>
  call("DELETE", `${path}/completions/${id}`, { uid: OWNER, ...options });
const setMinutes = (householdId, minutes) =>
  householdRef(householdId).collection("stats").doc("2026-12").set({ minutes });
// The chore's schedule as ISO strings (null when never set).
const schedule = async (householdId, choreId = "wipe") => {
  const { lastDoneAt, nextDueAt } = await storedChore(householdId, choreId);
  return {
    lastDoneAt: lastDoneAt?.toDate().toISOString() ?? null,
    nextDueAt: nextDueAt?.toDate().toISOString() ?? null,
  };
};
const YESTERDAY_NOON = "2026-12-04T10:00:00.000Z"; // 12:00 EET

test("DELETE /completions/:completionId of a done, skipped or postponed completion restores the schedule and the minutes", async () => {
  const id = "completions-undo-restore";
  const seeded = { recurrence: { type: "elastic", everyDays: 7 } };
  const path = await seed(id, [
    chore({ ...seeded, id: "done", lastDoneAt: day(-7) }),
    chore({ ...seeded, id: "skipped", lastDoneAt: day(-7) }),
    chore({ ...seeded, id: "postponed", lastDoneAt: day(-7) }),
  ]);
  await setMinutes(id, { [MEMBER]: 50 });

  for (const status of ["done", "skipped", "postponed"]) {
    const created = await complete(`${path}/${status}`, { status });
    assert.equal(created.status, 201, status);
    const undone = await undo(`${path}/${status}`, created.body.completion.id);
    assert.equal(undone.status, 204, status);
    assert.equal(undone.body, null, status);
    assert.deepEqual(
      await schedule(id, status),
      { lastDoneAt: iso(-7), nextDueAt: iso(0) },
      status,
    );
  }
  assert.equal(await completionCount(id), 0);
  assert.deepEqual(await monthMinutes(id), { [MEMBER]: 50 });
});

test("DELETE /completions/:completionId of an older completion keeps the newer schedule, in stack order restores it", async () => {
  const id = "completions-undo-stack";
  const path = `${await seed(id)}/wipe`;
  const older = await complete(path, {
    status: "done",
    on: addDays(TODAY, -1),
  });
  const newer = await complete(path, { status: "done" });
  assert.equal(older.status, 201);
  assert.equal(newer.status, 201);

  assert.equal((await undo(path, older.body.completion.id)).status, 204);
  assert.deepEqual(await schedule(id), {
    lastDoneAt: NOW.toISOString(),
    nextDueAt: iso(14),
  });

  assert.equal((await undo(path, newer.body.completion.id)).status, 204);
  assert.deepEqual(await schedule(id), {
    lastDoneAt: YESTERDAY_NOON,
    nextDueAt: iso(13),
  });
});

test("DELETE /completions/:completionId after a PATCH of the due day keeps the patched schedule", async () => {
  const id = "completions-undo-patched";
  const path = `${await seed(id)}/wipe`;
  const created = await complete(path, { status: "done" });
  const patched = await call("PATCH", path, {
    body: { dueOn: addDays(TODAY, 3) },
  });
  assert.equal(patched.status, 200);

  assert.equal((await undo(path, created.body.completion.id)).status, 204);
  assert.deepEqual(await schedule(id), {
    lastDoneAt: NOW.toISOString(),
    nextDueAt: iso(3),
  });
});

test("DELETE /completions/:completionId of a seed completion keeps the schedule and never makes minutes negative", async () => {
  const id = "completions-undo-seed";
  const path = `${await seed(id)}/wipe`;
  // The seed's shape: no `previous`, no `applied`.
  const seeded = (offset, uid) => ({
    chore: { id: "wipe", title: "Wipe the counter" },
    room: { id: "kitchen", name: "Kitchen" },
    by: { uid, name: uid },
    status: "done",
    doneAt: new Date(day(offset).getTime() + 12 * 60 * 60 * 1000),
    minutes: 30,
  });
  const completions = householdRef(id).collection("completions");
  await completions.doc("wipe--2026-12-04").set(seeded(-1, MEMBER));
  await completions.doc("wipe--2026-12-03").set(seeded(-2, OWNER));
  await setMinutes(id, { [MEMBER]: 10 });

  assert.equal((await undo(path, "wipe--2026-12-04")).status, 204);
  assert.equal((await undo(path, "wipe--2026-12-03")).status, 204);

  assert.equal(await completionCount(id), 0);
  assert.deepEqual(await schedule(id), { lastDoneAt: null, nextDueAt: iso(0) });
  assert.deepEqual(await monthMinutes(id), { [MEMBER]: 0, [OWNER]: 0 });
});

test("DELETE /completions/:completionId of a deleted chore's completion removes it and its minutes", async () => {
  const id = "completions-undo-orphan";
  const path = `${await seed(id)}/wipe`;
  const created = await complete(path, { status: "done" });
  assert.equal((await call("DELETE", path)).status, 204);

  assert.equal((await undo(path, created.body.completion.id)).status, 204);

  assert.equal(await completionCount(id), 0);
  assert.deepEqual(await monthMinutes(id), { [MEMBER]: 0 });
});

test("DELETE /completions/:completionId refuses an unknown, foreign or malformed ID, missing token and outsider and changes nothing", async () => {
  const id = "completions-undo-refused";
  const chores = await seed(id, [chore(), chore({ id: "other" })]);
  const path = `${chores}/wipe`;
  const created = await complete(path, { status: "done" });
  const completionId = created.body.completion.id;

  assert.equal((await undo(path, `wipe--${addDays(TODAY, -4)}`)).status, 404);
  assert.equal((await undo(`${chores}/other`, completionId)).status, 404);
  assert.equal((await undo(path, "x")).status, 404);
  assert.equal((await undo(path, completionId, { uid: null })).status, 401);
  assert.equal((await undo(path, completionId, { uid: OUTSIDER })).status, 403);

  assert.equal(await completionCount(id), 1);
  assert.deepEqual(await schedule(id), {
    lastDoneAt: NOW.toISOString(),
    nextDueAt: iso(14),
  });
  assert.deepEqual(await monthMinutes(id), { [MEMBER]: 20 });
  assert.equal((await undo(path, completionId)).status, 204);
  assert.equal((await undo(path, completionId)).status, 404);
});
