import { test, after } from "node:test";
import assert from "node:assert/strict";
import { closeDb, getDb } from "../src/db/firestore.js";
import { MAX_BATCH, createHouseholdStore } from "../src/db/households.js";

// A project of its own, so no other test sees these documents (TEST-4, DATA-7).
const PROJECT_ID = "demo-seed-store";

after(() => closeDb());

test("replaceHousehold stores more documents than one batch holds", async () => {
  // 1 household + 1 room + 1 chore + 501 completions = 504 writes: two batches.
  const completions = Array.from({ length: MAX_BATCH + 1 }, (_, index) => ({
    id: `c${index}`,
    status: "done",
    doneAt: new Date("2026-11-01T10:00:00Z"),
  }));
  const counts = await createHouseholdStore(PROJECT_ID).replaceHousehold({
    id: "big",
    household: { name: "Big", timezone: "Europe/Bucharest" },
    rooms: [{ id: "kitchen", name: "Kitchen" }],
    chores: [{ id: "wipe", title: "Wipe" }],
    completions,
  });

  assert.deepEqual(counts, { rooms: 1, chores: 1, completions: MAX_BATCH + 1 });
  const stored = await getDb(PROJECT_ID)
    .collection("households/big/completions")
    .count()
    .get();
  assert.equal(stored.data().count, MAX_BATCH + 1);
});
