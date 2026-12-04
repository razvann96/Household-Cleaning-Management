import { test, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { closeDb } from "../src/db/firestore.js";

const servers = [];

// Each test starts its own app, since the readiness check is configured per app.
async function startApp(options) {
  const server = createApp({ logRequests: false, ...options }).listen(0); // port 0: the system picks a free port
  servers.push(server);
  await once(server, "listening");
  return `http://localhost:${server.address().port}`;
}

after(async () => {
  for (const server of servers) {
    server.close();
  }
  await closeDb();
});

test("GET /api/health/ready returns 200 with status ready when Firestore answers", async () => {
  const baseUrl = await startApp({
    firebaseProjectId: "demo-household-cleaning",
  });

  const response = await fetch(`${baseUrl}/api/health/ready`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ready" });
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
});

test("GET /api/health/ready returns 503 and logs the cause when the database check fails, while GET /api/health stays 200", async (t) => {
  const logError = t.mock.method(console, "error", () => {});
  const baseUrl = await startApp({}); // no project ID: the default check throws

  const ready = await fetch(`${baseUrl}/api/health/ready`);
  const live = await fetch(`${baseUrl}/api/health`);

  assert.equal(ready.status, 503);
  assert.deepEqual(await ready.json(), { error: "Database unavailable" });
  assert.equal(logError.mock.callCount(), 1);
  assert.equal(live.status, 200);
});

test("GET /api/health/ready returns 503 when the database check does not answer in time", async (t) => {
  t.mock.method(console, "error", () => {});
  const baseUrl = await startApp({
    checkDatabase: () => new Promise(() => {}),
    readyTimeoutMs: 50,
  });

  const response = await fetch(`${baseUrl}/api/health/ready`);

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "Database unavailable" });
});
