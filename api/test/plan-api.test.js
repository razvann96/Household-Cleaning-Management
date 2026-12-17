import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { addDays, startOfDay } from "../src/dates.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const CALLER = "plan-api-caller";
const OTHER = "plan-api-other";
const NO_BUDGET = "plan-api-no-budget";
const OUTSIDER = "plan-api-outsider";
const HOUSEHOLD = "plan-api-home";
// The caller's other households, for the freshness score alone.
const QUARTER = "plan-api-quarter";
const UNSCHEDULED = "plan-api-unscheduled";
// Saturday 5 December 00:30 in Bucharest, while UTC is still Friday the 4th: a UTC bug fails.
const NOW = new Date("2026-12-04T22:30:00Z");
const ZONE = "Europe/Bucharest";
const TODAY = "2026-12-05";
const BUDGET = { mon: 0, tue: 0, wed: 0, thu: 0, fri: 10, sat: 90, sun: 0 };
const pathOf = (household) => `/api/households/${household}/plan/today`;

let server;
let baseUrl;
const tokens = {};

const db = () => getDb(PID);
const day = (offset) => startOfDay(addDays(TODAY, offset), ZONE);
const KITCHEN = { id: "kitchen", name: "Kitchen" };

const chore = (id, fields) => ({
  id,
  title: id,
  room: KITCHEN,
  appliance: null,
  action: null,
  recurrence: { type: "elastic", everyDays: 7 },
  minutes: 20,
  effort: 2,
  importance: 2,
  notify: "digest",
  assignee: null,
  nextDueAt: day(0),
  lastDoneAt: null,
  ...fields,
});

const completion = (id, uid, doneAt, minutes) => ({
  id,
  chore: { id: "done", title: "done" },
  room: KITCHEN,
  by: { uid, name: uid },
  status: "done",
  doneAt,
  minutes,
});

// A household of the caller alone with these chores.
async function seedOwn(id, chores) {
  const ref = db().collection("households").doc(id);
  await db().recursiveDelete(ref);
  await ref.set({
    name: id,
    timezone: ZONE,
    ownerId: CALLER,
    members: { [CALLER]: { name: "Caller", role: "owner" } },
    memberIds: [CALLER],
  });
  for (const { id: choreId, ...data } of chores) {
    await ref.collection("chores").doc(choreId).set(data);
  }
}

async function seed() {
  await seedOwn(QUARTER, [
    chore("overdue-3", { nextDueAt: day(-1), importance: 3 }),
    chore("upcoming-1", { nextDueAt: day(3), importance: 1 }),
  ]);
  await seedOwn(UNSCHEDULED, [chore("never", { nextDueAt: null })]);
  const ref = db().collection("households").doc(HOUSEHOLD);
  await db().recursiveDelete(ref);
  await ref.set({
    name: HOUSEHOLD,
    timezone: ZONE,
    ownerId: CALLER,
    members: {
      [CALLER]: { name: "Caller", role: "owner" },
      [OTHER]: { name: "Other", role: "member" },
      [NO_BUDGET]: { name: "No budget", role: "member" },
    },
    memberIds: [CALLER, OTHER, NO_BUDGET],
  });
  const chores = [
    chore("today-mine", { assignee: CALLER, minutes: 20 }),
    chore("overdue-pool", { nextDueAt: day(-2), minutes: 30 }),
    chore("overdue-long", { nextDueAt: day(-5), minutes: 120 }),
    chore("other-member", { assignee: OTHER }),
    chore("upcoming", { nextDueAt: day(2) }),
    chore("never", { nextDueAt: null }),
  ];
  // Today's window is 22:00 UTC on the 4th to 22:00 UTC on the 5th.
  const completions = [
    completion("mine-today", CALLER, new Date("2026-12-04T22:10:00Z"), 15),
    completion("other-today", OTHER, new Date("2026-12-04T22:20:00Z"), 20),
    completion("mine-yesterday", CALLER, new Date("2026-12-04T21:30:00Z"), 40),
  ];
  for (const [name, list] of [
    ["chores", chores],
    ["completions", completions],
  ]) {
    for (const { id, ...data } of list) {
      await ref.collection(name).doc(id).set(data);
    }
  }
  const profile = (uid, extra) => ({
    displayName: uid,
    email: `${uid}@example.com`,
    locale: "ro",
    householdIds: [HOUSEHOLD],
    ...extra,
  });
  await db()
    .collection("users")
    .doc(CALLER)
    .set(
      profile(CALLER, {
        timeBudget: BUDGET,
        householdIds: [HOUSEHOLD, QUARTER, UNSCHEDULED],
      }),
    );
  await db().collection("users").doc(NO_BUDGET).set(profile(NO_BUDGET));
}

before(async () => {
  for (const uid of [CALLER, OTHER, NO_BUDGET, OUTSIDER]) {
    await createTestUser(PID, {
      uid,
      displayName: uid,
      email: `${uid}@example.com`,
    });
    tokens[uid] = await idTokenFor(uid);
  }
  await seed();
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

async function getPlan(uid, household = HOUSEHOLD) {
  const headers = uid ? { Authorization: `Bearer ${tokens[uid]}` } : {};
  const response = await fetch(`${baseUrl}${pathOf(household)}`, {
    headers,
  });
  return { status: response.status, body: await response.json() };
}

test("GET /plan/today packs the caller's and the pool's due chores into today's local budget", async () => {
  const { status, body } = await getPlan(CALLER);

  assert.equal(status, 200);
  assert.equal(body.day, TODAY);
  assert.equal(body.budget, 90);
  assert.equal(body.used, 15);
  assert.equal(body.left, 75);
  assert.deepEqual(body.chores.map(({ id }) => id).sort(), [
    "overdue-pool",
    "today-mine",
  ]);
  assert.deepEqual(
    body.later.map(({ id }) => id),
    ["overdue-long"],
  );
  for (const entry of [...body.chores, ...body.later]) {
    for (const field of [
      "due",
      "priority",
      "title",
      "room",
      "minutes",
      "importance",
    ]) {
      assert.ok(entry[field] !== undefined, `${entry.id} has ${field}`);
    }
    assert.equal(entry.previous, undefined);
    assert.equal(entry.applied, undefined);
  }
});

test("GET /plan/today scores the home's freshness over every scheduled chore of the household", async () => {
  // Shared seed: the plan's own chores and those outside it (upcoming, other-member) count;
  // "never" does not. (0.5·2 + 0 + 0 + 0.5·2 + 1·2) / 10 = 40 %.
  assert.deepEqual((await getPlan(CALLER)).body.freshness, {
    percent: 40,
    level: "attention",
  });
  const quarter = await getPlan(CALLER, QUARTER);
  assert.equal(quarter.status, 200);
  assert.deepEqual(quarter.body.freshness, { percent: 25, level: "attention" });
});

test("GET /plan/today gives no freshness when no chore of the household is scheduled", async () => {
  const { status, body } = await getPlan(CALLER, UNSCHEDULED);

  assert.equal(status, 200);
  assert.equal(body.freshness, null);
});

test("GET /plan/today gives a member without a time budget 30 minutes", async () => {
  const { status, body } = await getPlan(NO_BUDGET);

  assert.equal(status, 200);
  assert.equal(body.budget, 30);
  assert.equal(body.used, 0);
});

test("GET /plan/today answers 403 to an outsider and 401 without a token", async () => {
  assert.equal((await getPlan(OUTSIDER)).status, 403);
  assert.equal((await getPlan(null)).status, 401);
});
