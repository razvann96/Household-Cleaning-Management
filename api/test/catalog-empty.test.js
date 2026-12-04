import { test, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { closeDb } from "../src/db/firestore.js";

// A project of its own that no test writes to, so the catalog stays empty (TEST-4).
// The emulator in single-project mode writes a "Multiple projectIds" warning to firestore-debug.log; not a failure.
const EMPTY_PROJECT_ID = "demo-catalog-empty";

const servers = [];

async function startApp(options) {
  const server = createApp({ logRequests: false, ...options }).listen(0); // port 0: the system picks a free port
  servers.push(server);
  await once(server, "listening");
  return `http://localhost:${server.address().port}/api/catalog`;
}

after(async () => {
  for (const server of servers) {
    server.close();
  }
  await closeDb();
});

test("the catalog lists return 200 with an empty array when the catalog was never written", async () => {
  const baseUrl = await startApp({ firebaseProjectId: EMPTY_PROJECT_ID });

  for (const path of [
    "room-types",
    "appliances",
    "actions",
    "chores",
    "templates",
  ]) {
    const response = await fetch(`${baseUrl}/${path}`);
    assert.equal(response.status, 200, path);
    assert.deepEqual(await response.json(), [], path);
  }
});

test("a catalog route returns 500 Internal server error when the database is unavailable", async (t) => {
  t.mock.method(console, "error", () => {});
  const baseUrl = await startApp({}); // no project ID: getDb rejects

  const response = await fetch(`${baseUrl}/chores`);

  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: "Internal server error" });
});
