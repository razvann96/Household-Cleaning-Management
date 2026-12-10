import { test, after } from "node:test";
import assert from "node:assert/strict";
import { closeDb } from "../src/db/firestore.js";
import { createHouseholdStore } from "../src/db/households.js";
import { createUserStore } from "../src/db/users.js";
import { runDigest } from "../src/digest/run.js";

// A project of its own that no test writes to, so the collection group is always empty (TEST-4).
// The emulator in single-project mode writes a "Multiple projectIds" warning to firestore-debug.log; not a failure.
const PID = "demo-digest-run-empty";
const NOW = new Date("2026-12-10T07:00:00Z");

const userStore = createUserStore(PID);
const householdStore = createHouseholdStore(PID);

after(() => closeDb());

test("runDigest on a project without push subscriptions resolves and sends nothing", async () => {
  const sent = [];
  const send = async (subscription, message) => {
    sent.push({ endpoint: subscription.endpoint, message });
  };
  await runDigest({ userStore, householdStore, send, now: () => NOW });
  assert.deepEqual(sent, []);
});
