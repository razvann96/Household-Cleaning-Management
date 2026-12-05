import { test } from "node:test";
import assert from "node:assert/strict";
import { nextDueAt } from "../src/recurrence.js";

// Summer time in Europe/Bucharest ends on 25 October 2026: EEST (UTC+3) before, EET (UTC+2) after.
const TIME_ZONE = "Europe/Bucharest";
const MONDAYS = { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=MO" };

test("a weekly Monday rule gives the next Monday at local midnight, before and after the summer-time change", () => {
  assert.equal(
    nextDueAt(
      MONDAYS,
      new Date("2026-10-14T10:00:00Z"),
      TIME_ZONE,
    ).toISOString(),
    "2026-10-18T21:00:00.000Z", // Monday 19 October, 00:00 EEST
  );
  assert.equal(
    nextDueAt(
      MONDAYS,
      new Date("2026-10-21T10:00:00Z"),
      TIME_ZONE,
    ).toISOString(),
    "2026-10-25T22:00:00.000Z", // Monday 26 October, 00:00 EET
  );
});

test("an elastic rule adds calendar days, across the summer-time change", () => {
  assert.equal(
    nextDueAt(
      { type: "elastic", everyDays: 7 },
      new Date("2026-10-20T10:00:00Z"),
      TIME_ZONE,
    ).toISOString(),
    "2026-10-26T22:00:00.000Z", // Tuesday 27 October, 00:00 EET
  );
});

test("a one-off chore has no next due day", () => {
  assert.equal(
    nextDueAt({ type: "once" }, new Date("2026-12-05T10:00:00Z"), TIME_ZONE),
    null,
  );
});
