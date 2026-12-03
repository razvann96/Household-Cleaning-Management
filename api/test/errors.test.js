import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { errorHandler } from "../src/middleware/errors.js";

let server;
let baseUrl;

before(async () => {
  const app = express();
  // Express 5 forwards a rejected promise to the error handler.
  app.get("/boom", async () => {
    throw new Error("secret detail");
  });
  app.use(errorHandler);
  server = app.listen(0);
  await once(server, "listening");
  baseUrl = `http://localhost:${server.address().port}`;
});

after(() => server.close());

test("an unexpected error returns 500 without the message or stack and logs the error", async (t) => {
  const logError = t.mock.method(console, "error", () => {});

  const response = await fetch(`${baseUrl}/boom`);
  const text = await response.text();

  assert.equal(response.status, 500);
  assert.deepEqual(JSON.parse(text), { error: "Internal server error" });
  assert.ok(!text.includes("secret detail"));
  assert.equal(logError.mock.callCount(), 1);
  assert.equal(logError.mock.calls[0].arguments[0].message, "secret detail");
});
