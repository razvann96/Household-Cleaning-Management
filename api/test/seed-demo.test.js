import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import catalog from "../src/catalog/catalog.json" with { type: "json" };
import ro from "../../web/src/i18n/locales/catalog/ro.json" with { type: "json" };
import { createApp } from "../src/app.js";
import { closeDb, getAuthClient, getDb } from "../src/db/firestore.js";
import { seedDemo } from "../src/seed/demo.js";
import { generateDemoHouseholds } from "../src/seed/households.js";
import { printToken } from "../src/seed/token.js";
import { PID } from "./helpers/auth.js";

// The emulator's default project, so the printed tokens are valid here; only this file uses
// demo-* and seed-* IDs in it (TEST-4, DATA-7).
const NOW = new Date("2026-12-04T10:00:00Z");
const ENV = {
  FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST,
  FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST,
  FIREBASE_PROJECT_ID: PID,
};
const QUIET = { error() {}, log() {} };
const OTHER = { name: "Other", timezone: "Europe/Bucharest" };

const households = () => getDb(PID).collection("households");
const demos = generateDemoHouseholds({ catalog, names: ro.catalog, now: NOW });

async function count(householdId, subcollection) {
  const snapshot = await households()
    .doc(householdId)
    .collection(subcollection)
    .count()
    .get();
  return snapshot.data().count;
}

function recordingLog() {
  const lines = [];
  const errors = [];
  return {
    lines,
    errors,
    log: {
      log: (line) => lines.push(line),
      error: (line) => errors.push(line),
    },
  };
}

let server;
let baseUrl;

before(async () => {
  await households().doc("seed-other").set(OTHER);
  await households()
    .doc("seed-other")
    .collection("rooms")
    .doc("kitchen")
    .set({ name: "Kitchen" });
  // Twice: the second run must delete and rewrite, not add.
  assert.equal(await seedDemo({ env: ENV, now: NOW, log: QUIET }), 0);
  assert.equal(await seedDemo({ env: ENV, now: NOW, log: QUIET }), 0);
  server = createApp({
    logRequests: false,
    firebaseProjectId: PID,
    now: () => NOW,
  }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  baseUrl = `http://localhost:${server.address().port}/api/households`;
});

after(async () => {
  server.close();
  await closeDb();
});

test("a second seed run keeps the demo counts and leaves other households alone", async () => {
  for (const demo of demos) {
    assert.equal(await count(demo.id, "rooms"), demo.rooms.length, demo.id);
    assert.equal(await count(demo.id, "chores"), demo.chores.length, demo.id);
    assert.equal(
      await count(demo.id, "completions"),
      demo.completions.length,
      demo.id,
    );
  }
  assert.deepEqual((await households().doc("seed-other").get()).data(), OTHER);
  assert.equal(await count("seed-other", "rooms"), 1);
});

test("after two seed runs every demo member exists once in Auth, with a profile of its household", async () => {
  const members = demos.flatMap((demo) =>
    Object.entries(demo.household.members).map(([uid, { name }]) => ({
      uid,
      name,
      householdId: demo.id,
    })),
  );
  const { users } = await getAuthClient(PID).getUsers(
    members.map(({ uid }) => ({ uid })),
  );

  assert.equal(users.length, 4);
  for (const { uid, name, householdId } of members) {
    const user = users.find((candidate) => candidate.uid === uid);
    assert.equal(user.displayName, name, uid);
    const profile = await getDb(PID).collection("users").doc(uid).get();
    assert.deepEqual(profile.data().householdIds, [householdId], uid);
  }
});

test("the API serves the seeded household and chores in every due state to a member's token", async () => {
  const { lines, log } = recordingLog();
  assert.equal(await printToken({ env: ENV, uid: "demo-apartment-1", log }), 0);
  const headers = { Authorization: `Bearer ${lines[0]}` };

  const response = await fetch(`${baseUrl}/demo-apartment`, { headers });
  assert.equal(response.status, 200);
  const household = await response.json();
  assert.equal(household.name, "Apartament demo");
  assert.equal(household.timezone, "Europe/Bucharest");
  assert.equal(household.ownerId, "demo-apartment-1");
  assert.equal(Object.keys(household.members).length, 3);

  const chores = await (
    await fetch(`${baseUrl}/demo-apartment/chores`, { headers })
  ).json();
  const dueStates = new Set(chores.map((chore) => chore.due));
  for (const due of ["overdue", "today", "upcoming"]) {
    assert.ok(dueStates.has(due), due);
  }
});

test("the token command refuses an unknown uid and creates no Auth user", async () => {
  const { errors, log } = recordingLog();

  assert.equal(await printToken({ env: ENV, uid: "seed-nobody", log }), 1);
  assert.match(errors[0], /User seed-nobody does not exist/);
  const { users } = await getAuthClient(PID).getUsers([{ uid: "seed-nobody" }]);
  assert.equal(users.length, 0);
});
