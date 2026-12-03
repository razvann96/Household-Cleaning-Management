import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";

let server;
let baseUrl;

before(async () => {
  server = createApp({ logRequests: false }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  baseUrl = `http://localhost:${server.address().port}`;
});

after(() => server.close());

test("GET /api/health returns 200 with status ok, the uptime and security headers", async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, "ok");
  assert.ok(Number.isInteger(body.uptimeSeconds) && body.uptimeSeconds >= 0);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
});

test("GET on an unknown route returns 404 in the error format, with security headers", async () => {
  const response = await fetch(`${baseUrl}/api/missing`);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    error: "Route GET /api/missing does not exist",
  });
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
});

test("a request with invalid JSON returns 400 in the error format", async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{bad",
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(typeof body.error, "string");
});

test("a JSON body over 100 kB returns 413 in the error format", async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify("x".repeat(101 * 1024)),
  });
  const body = await response.json();

  assert.equal(response.status, 413);
  assert.equal(typeof body.error, "string");
});
