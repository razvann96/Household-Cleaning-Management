import { test } from "node:test";
import assert from "node:assert/strict";
import rrule from "rrule";
import { addDays } from "../src/dates.js";
import { firstRuleDay, nextDueAt } from "../src/recurrence.js";
import { parseRule } from "../src/validation/rrule.js";

const { RRule } = rrule;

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

test("firstRuleDay gives the same first day as rrule on the shapes where they could differ", () => {
  const rules = [
    "FREQ=WEEKLY;BYDAY=MO",
    "FREQ=MONTHLY;BYDAY=-1FR",
    "FREQ=MONTHLY;BYMONTHDAY=-1",
    "FREQ=MONTHLY;BYDAY=SA;BYSETPOS=1",
    "FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29",
    "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO",
    "FREQ=WEEKLY",
    "FREQ=MONTHLY",
    "FREQ=YEARLY",
    "FREQ=YEARLY;BYMONTHDAY=15",
    "FREQ=WEEKLY;BYMONTH=3",
    "FREQ=WEEKLY;BYDAY=MO,FR;BYSETPOS=1",
    "FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1",
    "FREQ=MONTHLY;BYDAY=FR;BYSETPOS=-5",
    "FREQ=MONTHLY;BYMONTHDAY=13;BYDAY=FR",
    "FREQ=MONTHLY;BYDAY=FR,1FR",
    "FREQ=YEARLY;BYDAY=-1SU",
    "FREQ=YEARLY;BYDAY=1MO",
    "FREQ=YEARLY;BYMONTH=1,3;BYDAY=1MO",
    "FREQ=YEARLY;BYMONTH=3,6;BYSETPOS=2",
  ];
  // All match within the window, so rrule stays fast, except BYMONTH=3,6;BYSETPOS=2 from 31 December
  // (June has no 31st): both give null there, rrule after ~0.1 s.
  for (const from of ["2026-12-06", "2026-12-09", "2026-12-31"]) {
    for (const rule of rules) {
      const dtstart = new Date(`${from}T00:00:00Z`);
      const expected = new RRule({
        ...RRule.parseString(rule),
        interval: 1,
        dtstart,
      }).after(dtstart, true);
      assert.equal(
        firstRuleDay(parseRule(rule), from, addDays(from, 730)),
        expected?.toISOString().slice(0, 10) ?? null,
        `${rule} from ${from}`,
      );
    }
  }
});

test("a fixed rule with since counts its interval from since, whatever the completion day", () => {
  const everyOtherMonday = {
    type: "fixed",
    rule: "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO",
    since: "2026-12-14",
  };
  for (const day of ["2026-12-14", "2026-12-20", "2026-12-27"]) {
    assert.equal(
      nextDueAt(
        everyOtherMonday,
        new Date(`${day}T10:00:00Z`),
        TIME_ZONE,
      ).toISOString(),
      "2026-12-27T22:00:00.000Z", // Monday 28 December, 00:00 EET
      day,
    );
  }
});

test("a one-off chore has no next due day", () => {
  assert.equal(
    nextDueAt({ type: "once" }, new Date("2026-12-05T10:00:00Z"), TIME_ZONE),
    null,
  );
});
