import { test } from "node:test";
import assert from "node:assert/strict";
import { freshnessOf, levelOf } from "../src/freshness.js";

// The cases of web/src/__tests__/freshness.spec.js: both helpers must agree (D223).
test("freshnessOf weights each chore by its importance, 2 when missing", () => {
  assert.deepEqual(
    freshnessOf([
      { due: "overdue", importance: 3 },
      { due: "upcoming", importance: 1 },
    ]),
    { percent: 25, level: "attention" },
  );
  assert.deepEqual(
    freshnessOf([{ due: "overdue" }, { due: "upcoming", importance: 1 }]),
    { percent: 33, level: "attention" },
  );
});

test("levelOf splits at 80 and 50, and freshnessOf takes the level of its rounded %", () => {
  assert.deepEqual([80, 79, 50, 49].map(levelOf), [
    "fresh",
    "okay",
    "okay",
    "attention",
  ]);
  assert.deepEqual(
    freshnessOf([
      { due: "overdue", importance: 2 },
      { due: "upcoming", importance: 2 },
      { due: "upcoming", importance: 2 },
    ]),
    { percent: 67, level: "okay" },
  );
});

test("freshnessOf gives no score without a scheduled chore", () => {
  assert.equal(
    freshnessOf([{ due: null }, { due: null, importance: 3 }]),
    null,
  );
  assert.equal(freshnessOf([]), null);
});
