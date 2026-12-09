import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../src/config.js";

test("loadConfig uses port 3000 when PORT is unset or empty, and a valid PORT otherwise", () => {
  assert.equal(loadConfig({}).port, 3000);
  assert.equal(loadConfig({ PORT: "" }).port, 3000);
  assert.equal(loadConfig({ PORT: "8080" }).port, 8080);
});

test("loadConfig rejects a PORT that is not a number with an error naming PORT", () => {
  assert.throws(() => loadConfig({ PORT: "abc" }), /PORT/);
});

test("loadConfig reads FIREBASE_PROJECT_ID, and gives null when it is unset or empty", () => {
  assert.equal(
    loadConfig({ FIREBASE_PROJECT_ID: "demo-household-cleaning" })
      .firebaseProjectId,
    "demo-household-cleaning",
  );
  assert.equal(loadConfig({}).firebaseProjectId, null);
  assert.equal(loadConfig({ FIREBASE_PROJECT_ID: "" }).firebaseProjectId, null);
});

test("loadConfig reads FIREBASE_STORAGE_BUCKET, and gives null when it is unset or blank", () => {
  assert.equal(
    loadConfig({
      FIREBASE_STORAGE_BUCKET: " demo-household-cleaning.appspot.com ",
    }).storageBucket,
    "demo-household-cleaning.appspot.com",
  );
  assert.equal(loadConfig({}).storageBucket, null);
  assert.equal(
    loadConfig({ FIREBASE_STORAGE_BUCKET: "  " }).storageBucket,
    null,
  );
});
