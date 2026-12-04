import { test, after } from "node:test";
import assert from "node:assert/strict";
import { closeDb, getDb } from "../src/db/firestore.js";
import { seedDemo } from "../src/seed/demo.js";
import { printToken } from "../src/seed/token.js";

// A project of its own, so no other test sees these documents (TEST-4, DATA-7).
const PROJECT_ID = "demo-seed-guard";

after(() => closeDb());

function recordingLog() {
  const errors = [];
  return {
    errors,
    log: { error: (message) => errors.push(message), log() {} },
  };
}

async function storedHouseholds() {
  const snapshot = await getDb(PROJECT_ID).collection("households").get();
  return snapshot.size;
}

test("the seed refuses to write without an emulator host", async () => {
  const { errors, log } = recordingLog();
  const code = await seedDemo({
    env: { FIREBASE_PROJECT_ID: PROJECT_ID },
    log,
  });

  assert.equal(code, 1);
  assert.match(errors[0], /FIRESTORE_EMULATOR_HOST is not set/);
  assert.equal(await storedHouseholds(), 0);
});

test("the seed refuses a project without the demo- prefix", async () => {
  const { errors, log } = recordingLog();
  const env = {
    FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST,
    FIREBASE_PROJECT_ID: "household-cleaning",
  };

  assert.equal(await seedDemo({ env, log }), 1);
  assert.match(errors[0], /must start with "demo-"/);
});

test("the seed refuses to write without an Auth emulator host", async () => {
  const { errors, log } = recordingLog();
  const env = {
    FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST,
    FIREBASE_PROJECT_ID: PROJECT_ID,
  };

  assert.equal(await seedDemo({ env, log }), 1);
  assert.match(errors[0], /FIREBASE_AUTH_EMULATOR_HOST is not set/);
  assert.equal(await storedHouseholds(), 0);
});

test("the token command refuses a missing Auth emulator host and a non-demo project", async () => {
  const { errors, log } = recordingLog();
  const noAuthHost = { FIREBASE_PROJECT_ID: PROJECT_ID };
  const realProject = {
    FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST,
    FIREBASE_PROJECT_ID: "household-cleaning",
  };

  assert.equal(await printToken({ env: noAuthHost, uid: "u1", log }), 1);
  assert.equal(await printToken({ env: realProject, uid: "u1", log }), 1);
  assert.match(errors[0], /FIREBASE_AUTH_EMULATOR_HOST is not set/);
  assert.match(errors[1], /must start with "demo-"/);
});
