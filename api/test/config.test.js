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

const VAPID = {
  VAPID_PUBLIC_KEY: "public",
  VAPID_PRIVATE_KEY: "private",
  VAPID_SUBJECT: "mailto:admin@example.com",
};

test("loadConfig turns the digest scheduler on with the VAPID keys and a project ID, and leaves it off when unset", () => {
  const on = loadConfig({
    ...VAPID,
    FIREBASE_PROJECT_ID: "demo-household-cleaning",
    DIGEST_SCHEDULER: "on",
  });
  assert.equal(on.digestScheduler, true);
  assert.deepEqual(on.push, {
    publicKey: "public",
    privateKey: "private",
    subject: "mailto:admin@example.com",
  });

  const unset = loadConfig({});
  assert.equal(unset.digestScheduler, false);
  assert.equal(unset.push, null);
});

test("loadConfig rejects DIGEST_SCHEDULER=on without the VAPID keys or without a project ID, and a partial VAPID set", () => {
  assert.throws(
    () =>
      loadConfig({
        FIREBASE_PROJECT_ID: "demo-household-cleaning",
        DIGEST_SCHEDULER: "on",
      }),
    /DIGEST_SCHEDULER=on needs VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT/,
  );
  assert.throws(
    () => loadConfig({ ...VAPID, DIGEST_SCHEDULER: "on" }),
    /DIGEST_SCHEDULER=on needs FIREBASE_PROJECT_ID/,
  );
  assert.throws(
    () => loadConfig({ VAPID_PUBLIC_KEY: "public" }),
    /VAPID_PRIVATE_KEY/,
  );
});
