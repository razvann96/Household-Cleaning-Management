import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { closeDb, getAuthClient, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// The emulator's default project, with uids of this file only (TEST-4).
const NEW_USER = {
  uid: "me-new",
  displayName: "Ana Pop",
  email: "me-new@example.com",
};
const READER = {
  uid: "me-reader",
  displayName: "Ion Pop",
  email: "me-reader@example.com",
};

let server;
let url;

const profileDoc = (uid) => getDb(PID).collection("users").doc(uid);

before(async () => {
  for (const user of [NEW_USER, READER]) {
    await createTestUser(PID, user);
    await profileDoc(user.uid).delete();
  }
  server = createApp({ logRequests: false, firebaseProjectId: PID }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  url = `http://localhost:${server.address().port}/api/me`;
});

after(async () => {
  server.close();
  await closeDb();
});

async function call(method, token) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const response = await fetch(url, { method, headers });
  return {
    status: response.status,
    location: response.headers.get("location"),
    body: await response.json(),
  };
}

// Unsigned, as the emulator accepts them, so only the claim under test is wrong.
function unsignedToken(claims) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const payload = {
    iss: `https://securetoken.google.com/${PID}`,
    aud: PID,
    sub: READER.uid,
    iat: now - 60,
    auth_time: now - 60,
    exp: now + 3600,
    ...claims,
  };
  return `${encode({ alg: "none", typ: "JWT" })}.${encode(payload)}.`;
}

test("/api/me answers 401 without a valid bearer token", async () => {
  const past = Math.floor(Date.now() / 1000) - 7200;
  const headers = [
    {},
    { Authorization: "Basic x" },
    { Authorization: "Bearer abc" },
    { Authorization: `Bearer ${unsignedToken({ aud: "other" })}` },
    {
      Authorization: `Bearer ${unsignedToken({ iat: past, auth_time: past, exp: past + 3600 })}`,
    },
  ];
  for (const header of headers) {
    const response = await fetch(url, { headers: header });
    assert.equal(response.status, 401, JSON.stringify(header));
    assert.ok((await response.json()).error);
  }
});

test("PUT /api/me creates the profile with 201, then refreshes it from a new token with 200", async () => {
  const created = await call("PUT", await idTokenFor(NEW_USER.uid));

  assert.equal(created.status, 201);
  assert.equal(created.location, "/api/me");
  assert.deepEqual(created.body, {
    id: NEW_USER.uid,
    displayName: NEW_USER.displayName,
    email: NEW_USER.email,
    locale: "ro",
    householdIds: [],
  });

  await getAuthClient(PID).updateUser(NEW_USER.uid, {
    displayName: "Ana Ionescu",
  });
  const refreshed = await call("PUT", await idTokenFor(NEW_USER.uid));

  assert.equal(refreshed.status, 200);
  assert.equal(refreshed.body.displayName, "Ana Ionescu");
  assert.deepEqual(refreshed.body.householdIds, []);
});

test("GET /api/me answers 404 without writing before PUT, and the profile after it", async () => {
  const token = await idTokenFor(READER.uid);

  const missing = await call("GET", token);
  assert.equal(missing.status, 404);
  assert.equal((await profileDoc(READER.uid).get()).exists, false);

  await call("PUT", token);
  const found = await call("GET", token);
  assert.equal(found.status, 200);
  assert.equal(found.body.id, READER.uid);
  assert.equal(found.body.displayName, READER.displayName);
  assert.equal(found.body.createdAt, undefined);
});
