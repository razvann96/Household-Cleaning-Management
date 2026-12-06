import { test } from "node:test";
import assert from "node:assert/strict";
import { splitMinutes } from "../src/completions.js";

test("splitMinutes splits a total by weight into integers that add up to it", () => {
  const cases = [
    [45, [10, 20], [15, 30]],
    [2, [10, 10, 10, 10], [1, 1, 0, 0]],
    [7, [10, 20, 30], [1, 2, 4]], // the leftover minute goes to a later chore
    [5, [0, 0], [3, 2]],
    [30, [], []],
  ];
  for (const [total, weights, expected] of cases) {
    const shares = splitMinutes(total, weights);
    assert.deepEqual(shares, expected, `${total} over ${weights}`);
    if (weights.length > 0) {
      assert.equal(
        shares.reduce((a, b) => a + b, 0),
        total,
      );
    }
  }
});
