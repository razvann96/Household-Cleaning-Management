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
