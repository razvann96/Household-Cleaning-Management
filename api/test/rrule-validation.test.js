import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRule } from "../src/validation/rrule.js";

test("the allow-list accepts the household repeat rules and returns their typed parts", () => {
  for (const rule of [
    "FREQ=WEEKLY;BYDAY=MO",
    "FREQ=MONTHLY;BYDAY=-1FR",
    "FREQ=MONTHLY;BYMONTHDAY=-1",
    "FREQ=MONTHLY;BYDAY=SA;BYSETPOS=1",
    "FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29",
    "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO",
  ]) {
    assert.notEqual(parseRule(rule), null, rule);
  }
  assert.deepEqual(parseRule("FREQ=MONTHLY;BYDAY=-1FR"), {
    freq: "MONTHLY",
    byDay: [{ n: -1, weekday: "FR" }],
    byMonthDay: [],
    byMonth: [],
    bySetPos: [],
  });
});

test("the allow-list refuses unknown parts, bad shapes, out-of-range values and long rules", () => {
  // Otherwise valid, so only the length check refuses it.
  const long = `FREQ=MONTHLY;BYMONTHDAY=1${",1".repeat(88)}`;
  assert.equal(long.length, 201);
  for (const rule of [
    "FREQ=HOURLY",
    "FREQ=WEEKLY;COUNT=3",
    "freq=weekly",
    "RRULE:FREQ=WEEKLY",
    "FREQ=WEEKLY;FREQ=DAILY",
    "INTERVAL=2",
    "FREQ=DAILY;INTERVAL=0",
    "FREQ=WEEKLY;BYDAY=1MO",
    "FREQ=YEARLY;BYMONTH=13",
    "FREQ=MONTHLY;BYSETPOS=1",
    "FREQ=WEEKLY;constructor=1",
    long,
    42,
  ]) {
    assert.equal(parseRule(rule), null, String(rule));
  }
});
