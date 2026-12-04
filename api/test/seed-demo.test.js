import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import catalog from "../src/catalog/catalog.json" with { type: "json" };
import ro from "../../web/src/i18n/locales/catalog/ro.json" with { type: "json" };
import { createApp } from "../src/app.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { seedDemo } from "../src/seed/demo.js";
import { generateDemoHouseholds } from "../src/seed/households.js";

// A project of its own, so no other test sees these documents (TEST-4, DATA-7).
const PROJECT_ID = "demo-seed-data";
const NOW = new Date("2026-12-04T10:00:00Z");
const ENV = {
  FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST,
  FIREBASE_PROJECT_ID: PROJECT_ID,
};
const QUIET = { error() {}, log() {} };
const OTHER = { name: "Other", timezone: "Europe/Bucharest" };

const households = () => getDb(PROJECT_ID).collection("households");

async function count(householdId, subcollection) {
  const snapshot = await households()
    .doc(householdId)
    .collection(subcollection)
    .count()
    .get();
  return snapshot.data().count;
}

let server;
let baseUrl;

before(async () => {
  await households().doc("other").set(OTHER);
  await households()
    .doc("other")
    .collection("rooms")
    .doc("kitchen")
    .set({ name: "Kitchen" });
  // Twice: the second run must delete and rewrite, not add.
  assert.equal(await seedDemo({ env: ENV, now: NOW, log: QUIET }), 0);
  assert.equal(await seedDemo({ env: ENV, now: NOW, log: QUIET }), 0);
  server = createApp({
    logRequests: false,
    firebaseProjectId: PROJECT_ID,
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
  const demos = generateDemoHouseholds({
    catalog,
    names: ro.catalog,
    now: NOW,
  });
  for (const demo of demos) {
    assert.equal(await count(demo.id, "rooms"), demo.rooms.length, demo.id);
    assert.equal(await count(demo.id, "chores"), demo.chores.length, demo.id);
    assert.equal(
      await count(demo.id, "completions"),
      demo.completions.length,
      demo.id,
    );
  }
  assert.deepEqual((await households().doc("other").get()).data(), OTHER);
  assert.equal(await count("other", "rooms"), 1);
});

test("the API serves the seeded household and chores in every due state", async () => {
  const household = await (await fetch(`${baseUrl}/demo-apartment`)).json();
  assert.equal(household.name, "Apartament demo");
  assert.equal(household.timezone, "Europe/Bucharest");
  assert.equal(household.ownerId, "demo-apartment-1");
  assert.equal(Object.keys(household.members).length, 3);

  const chores = await (await fetch(`${baseUrl}/demo-apartment/chores`)).json();
  const dueStates = new Set(chores.map((chore) => chore.due));
  for (const due of ["overdue", "today", "upcoming"]) {
    assert.ok(dueStates.has(due), due);
  }
});
