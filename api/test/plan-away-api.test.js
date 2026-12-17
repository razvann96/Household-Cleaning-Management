import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { startOfDay } from "../src/dates.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4). GHOST is an assignee without a users/ document.
const TRAVELER = "plan-away-traveler";
const CALLER = "plan-away-caller";
const GHOST = "plan-away-ghost";
const HOME_RO = { id: "plan-away-ro", timezone: "Europe/Bucharest" };
const HOME_NY = { id: "plan-away-ny", timezone: "America/New_York" };
// 00:30 on Saturday 5 December in Bucharest, 17:30 on Friday the 4th in New York.
const NOW = new Date("2026-12-04T22:30:00Z");
const AWAY = { from: "2026-12-05", to: "2026-12-05" };

let server;
let baseUrl;
const tokens = {};

const db = () => getDb(PID);
const KITCHEN = { id: "kitchen", name: "Kitchen" };

const chore = (id, assignee, nextDueAt) => ({
  title: id,
  room: KITCHEN,
  appliance: null,
  action: null,
  recurrence: { type: "elastic", everyDays: 7 },
  minutes: 10,
  effort: 2,
  importance: 2,
  notify: "digest",
  assignee,
  nextDueAt,
  lastDoneAt: null,
  id,
});

async function seedHousehold({ id, timezone }, memberIds, chores) {
  const ref = db().collection("households").doc(id);
  await db().recursiveDelete(ref);
  await ref.set({
    name: id,
    timezone,
    ownerId: memberIds[0],
    members: Object.fromEntries(
      memberIds.map((uid, i) => [
        uid,
        { name: uid, role: i === 0 ? "owner" : "member" },
      ]),
    ),
    memberIds,
  });
  for (const { id: choreId, ...data } of chores) {
    await ref.collection("chores").doc(choreId).set(data);
  }
}

const profile = (uid, extra) => ({
  displayName: uid,
  email: `${uid}@example.com`,
  locale: "ro",
  householdIds: [HOME_RO.id, HOME_NY.id],
  ...extra,
});

before(async () => {
  for (const uid of [TRAVELER, CALLER]) {
    await createTestUser(PID, {
      uid,
      displayName: uid,
      email: `${uid}@example.com`,
    });
    tokens[uid] = await idTokenFor(uid);
  }
  const roToday = startOfDay("2026-12-05", HOME_RO.timezone);
  await seedHousehold(
    HOME_RO,
    [CALLER, TRAVELER, GHOST],
    [
      chore("ro-traveler", TRAVELER, roToday),
      chore("ro-ghost", GHOST, roToday),
    ],
  );
  await seedHousehold(
    HOME_NY,
    [TRAVELER],
    [
      chore(
        "ny-traveler",
        TRAVELER,
        startOfDay("2026-12-04", HOME_NY.timezone),
      ),
    ],
  );
  await db()
    .collection("users")
    .doc(TRAVELER)
    .set(profile(TRAVELER, { away: AWAY }));
  await db().collection("users").doc(CALLER).set(profile(CALLER));
  await db().collection("users").doc(GHOST).delete();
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

async function getPlan(uid, household) {
  const response = await fetch(
    `${baseUrl}/api/households/${household.id}/plan/today`,
    { headers: { Authorization: `Bearer ${tokens[uid]}` } },
  );
  return { status: response.status, body: await response.json() };
}

const planIds = ({ chores, later }) =>
  [...chores, ...later].map(({ id }) => id).sort();

test("GET /plan/today reads the away period by each household's local day", async () => {
  const ro = await getPlan(TRAVELER, HOME_RO);
  assert.equal(ro.status, 200);
  assert.equal(ro.body.day, "2026-12-05");
  assert.deepEqual(ro.body.away, AWAY);
  assert.deepEqual(ro.body.chores, []);
  assert.deepEqual(ro.body.later, []);
  assert.equal(ro.body.budget, 30);
  // The home keeps ageing while the member is away: two chores due today, importance 2 (R3).
  assert.deepEqual(ro.body.freshness, { percent: 50, level: "okay" });

  const ny = await getPlan(TRAVELER, HOME_NY);
  assert.equal(ny.status, 200);
  assert.equal(ny.body.day, "2026-12-04");
  assert.equal(ny.body.away, undefined);
  assert.deepEqual(planIds(ny.body), ["ny-traveler"]);
});

test("GET /plan/today gives the caller the due chores of a member away today, skipping missing profiles", async () => {
  const { status, body } = await getPlan(CALLER, HOME_RO);

  assert.equal(status, 200);
  assert.equal(body.away, undefined);
  assert.deepEqual(planIds(body), ["ro-traveler"]);
});
