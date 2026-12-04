import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { closeDb, getDb } from "../src/db/firestore.js";

const PROJECT_ID = "demo-household-cleaning";

after(() => closeDb());

test("getDb returns one cached database that writes and reads documents, and still rejects a missing project ID", async () => {
  const db = getDb(PROJECT_ID);
  const document = db.collection("test-firestore-connection").doc(randomUUID());
  await document.set({ title: "Descale the kettle", everyDays: 30 });

  const snapshot = await document.get();

  assert.deepEqual(snapshot.data(), {
    title: "Descale the kettle",
    everyDays: 30,
  });
  assert.equal(getDb(PROJECT_ID), db);
  assert.throws(() => getDb(null), /FIREBASE_PROJECT_ID/);
});
