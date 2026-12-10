import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { Timestamp } from "firebase-admin/firestore";
import { createApp } from "../src/app.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { subscriptionId } from "../src/validation/push.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// The emulator's default project, not demo-digest-run, whose test reads every subscription in its
// project (TD-daily-digest-F1); uids of this file only, one per test (TEST-4).
const USERS = [
  "push-reader",
  "push-saver",
  "push-updater",
  "push-ssrf",
  "push-keys",
  "push-many",
  "push-remover",
  "push-owner",
  "push-other",
].map((uid) => ({ uid, displayName: uid, email: `${uid}@example.com` }));

const b64 = (bytes) => Buffer.from(bytes).toString("base64url");
const KEYS = {
  p256dh: b64([0x04, ...Array(64).fill(7)]),
  auth: b64(Array(16).fill(9)),
};
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc";

let server;
let unconfigured;
let base;
let unconfiguredBase;
const tokens = {};

const subscriptionsOf = (uid) =>
  getDb(PID).collection("users").doc(uid).collection("pushSubscriptions");

async function listen(app) {
  const listening = app.listen(0); // port 0: the system picks a free port
  await once(listening, "listening");
  return [listening, `http://localhost:${listening.address().port}/api`];
}

before(async () => {
  for (const user of USERS) {
    await createTestUser(PID, user);
    await getDb(PID).recursiveDelete(subscriptionsOf(user.uid));
    tokens[user.uid] = await idTokenFor(user.uid);
  }
  const options = { logRequests: false, firebaseProjectId: PID };
  [server, base] = await listen(
    createApp({ ...options, pushPublicKey: "test-public-key" }),
  );
  [unconfigured, unconfiguredBase] = await listen(createApp(options));
});

after(async () => {
  server.close();
  unconfigured.close();
  await closeDb();
});

async function call(method, path, uid, body, root = base) {
  const headers = uid ? { Authorization: `Bearer ${tokens[uid]}` } : {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(`${root}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    location: response.headers.get("location"),
    text,
    body: text ? JSON.parse(text) : null,
  };
}

const subscribe = (uid, body) =>
  call("POST", "/me/push-subscriptions", uid, body);

test("GET /api/push/public-key returns the configured VAPID public key", async () => {
  const response = await call("GET", "/push/public-key", "push-reader");
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { publicKey: "test-public-key" });
});

test("GET /api/push/public-key without a token returns 401", async () => {
  const response = await call("GET", "/push/public-key");
  assert.equal(response.status, 401);
});

test("GET /api/push/public-key without configured keys returns 503", async () => {
  const response = await call(
    "GET",
    "/push/public-key",
    "push-reader",
    undefined,
    unconfiguredBase,
  );
  assert.equal(response.status, 503);
  assert.deepEqual(response.body, { error: "Push not configured" });
});

test("POST /api/me/push-subscriptions stores a new subscription and returns only its id", async () => {
  const response = await subscribe("push-saver", {
    endpoint: ENDPOINT,
    expirationTime: null,
    keys: KEYS,
  });
  const id = subscriptionId(ENDPOINT);
  assert.equal(response.status, 201);
  assert.deepEqual(response.body, { id });
  assert.equal(response.location, `/api/me/push-subscriptions/${id}`);
  assert.ok(!response.text.includes(ENDPOINT));
  const stored = await subscriptionsOf("push-saver").doc(id).get();
  assert.deepEqual(
    { endpoint: stored.get("endpoint"), keys: stored.get("keys") },
    { endpoint: ENDPOINT, keys: KEYS },
  );
  assert.ok(stored.get("createdAt") instanceof Timestamp);
});

test("POST /api/me/push-subscriptions with a known endpoint updates its keys and returns 200", async () => {
  const id = subscriptionId(ENDPOINT);
  await subscribe("push-updater", { endpoint: ENDPOINT, keys: KEYS });
  const before = await subscriptionsOf("push-updater").doc(id).get();
  const auth = b64(Array(16).fill(1));
  const response = await subscribe("push-updater", {
    endpoint: ENDPOINT,
    keys: { ...KEYS, auth },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { id });
  const all = await subscriptionsOf("push-updater").get();
  assert.equal(all.size, 1);
  assert.equal(all.docs[0].get("keys").auth, auth);
  assert.ok(all.docs[0].get("createdAt").isEqual(before.get("createdAt")));
});

test("POST /api/me/push-subscriptions with an endpoint outside the allow-list returns 400 and stores nothing", async () => {
  const endpoint = "https://evil.example/#fcm.googleapis.com";
  const response = await subscribe("push-ssrf", { endpoint, keys: KEYS });
  assert.equal(response.status, 400);
  assert.ok(response.body.fields.endpoint);
  assert.ok(!response.text.includes(endpoint));
  assert.equal((await subscriptionsOf("push-ssrf").get()).size, 0);
});

test("POST /api/me/push-subscriptions with an extra key field returns 400 and stores nothing", async () => {
  const response = await subscribe("push-keys", {
    endpoint: ENDPOINT,
    keys: { ...KEYS, extra: "x" },
  });
  assert.equal(response.status, 400);
  assert.ok(response.body.fields.keys);
  assert.equal((await subscriptionsOf("push-keys").get()).size, 0);
});

test("POST /api/me/push-subscriptions for an 11th device replaces the oldest", async () => {
  const subscriptions = subscriptionsOf("push-many");
  const endpoints = Array.from({ length: 10 }, (_, i) => `${ENDPOINT}${i}`);
  await Promise.all(
    endpoints.map((endpoint, i) =>
      subscriptions.doc(subscriptionId(endpoint)).set({
        endpoint,
        keys: KEYS,
        createdAt: Timestamp.fromMillis(Date.UTC(2026, 0, 1 + i)),
      }),
    ),
  );
  const newest = `${ENDPOINT}new`;
  const response = await subscribe("push-many", {
    endpoint: newest,
    keys: KEYS,
  });
  assert.equal(response.status, 201);
  const ids = (await subscriptions.get()).docs.map((doc) => doc.id);
  assert.equal(ids.length, 10);
  assert.ok(!ids.includes(subscriptionId(endpoints[0])));
  assert.ok(ids.includes(subscriptionId(newest)));
});

test("DELETE /api/me/push-subscriptions/:id removes the caller's subscription", async () => {
  const { body } = await subscribe("push-remover", {
    endpoint: ENDPOINT,
    keys: KEYS,
  });
  const response = await call(
    "DELETE",
    `/me/push-subscriptions/${body.id}`,
    "push-remover",
  );
  assert.equal(response.status, 204);
  assert.equal((await subscriptionsOf("push-remover").get()).size, 0);
});

test("DELETE /api/me/push-subscriptions/:id of another user, unknown or malformed returns the same 404", async () => {
  const { body } = await subscribe("push-owner", {
    endpoint: ENDPOINT,
    keys: KEYS,
  });
  for (const id of [body.id, subscriptionId(`${ENDPOINT}x`), "__x__"]) {
    const response = await call(
      "DELETE",
      `/me/push-subscriptions/${id}`,
      "push-other",
    );
    assert.equal(response.status, 404, id);
    assert.deepEqual(response.body, { error: "Push subscription not found" });
  }
  assert.ok((await subscriptionsOf("push-owner").doc(body.id).get()).exists);
});
