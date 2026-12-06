import { test } from "node:test";
import assert from "node:assert/strict";
import rrule from "rrule";
import { addDays, dayKey } from "../src/dates.js";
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

// The next due day of a fixed recurrence, as a day key in TIME_ZONE.
const nextDay = (recurrence, day) => {
  const next = nextDueAt(
    { type: "fixed", ...recurrence },
    new Date(`${day}T10:00:00Z`),
    TIME_ZONE,
  );
  return next === null ? null : dayKey(next, TIME_ZONE);
};

test("a fixed rule gives the first rule day after the completion day, and since when done before it", () => {
  assert.equal(
    nextDay({ rule: "FREQ=WEEKLY;BYDAY=MO" }, "2026-12-06"),
    "2026-12-07",
  ); // done on Sunday, due on Monday
  assert.equal(
    nextDay(
      { rule: "FREQ=WEEKLY;BYDAY=MO", since: "2026-12-14" },
      "2026-12-08",
    ),
    "2026-12-14",
  );
  assert.equal(
    nextDay(
      { rule: "FREQ=WEEKLY;BYDAY=MO,FR;BYSETPOS=1", since: "2026-12-04" },
      "2026-12-01",
    ),
    "2026-12-04",
  );
  assert.equal(
    nextDay({ rule: "FREQ=WEEKLY", since: "2026-12-07" }, "2026-12-10"), // Thursday
    "2026-12-14",
  );
});

test("a rule without a day in the next 731 days gives null", () => {
  const since = "2026-12-05";
  assert.equal(
    nextDay({ rule: "FREQ=YEARLY;INTERVAL=99", since }, since),
    null,
  );
});

test("nextDueAt gives the same day as rrule counted from since, with the real interval", () => {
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
    // FREQ=MONTHLY;BYDAY=FR;BYSETPOS=-5 is checked in the next test: rrule 2.8.1 takes
    // `slice(-5)[0]`, so a month with four Fridays gives its first one instead of none.
    "FREQ=MONTHLY;BYMONTHDAY=13;BYDAY=FR",
    "FREQ=MONTHLY;BYDAY=FR,1FR",
    "FREQ=YEARLY;BYDAY=-1SU",
    "FREQ=YEARLY;BYDAY=1MO",
    "FREQ=YEARLY;BYMONTH=1,3;BYDAY=1MO",
    "FREQ=YEARLY;BYMONTH=3,6;BYSETPOS=2",
    "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,FR;BYSETPOS=1",
    "FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=-1",
    "FREQ=DAILY;INTERVAL=5",
  ];
  const mondayOf = (day) =>
    addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
  for (const rule of rules) {
    const since = firstRuleDay(parseRule(rule), "2026-12-01", "2028-12-01");
    const dtstart = new Date(`${since}T00:00:00Z`);
    const rrule = new RRule({ ...RRule.parseString(rule), dtstart });
    for (const offset of [0, 3, 9, 30]) {
      const day = addDays(since, offset);
      const found =
        rrule
          .after(new Date(`${day}T00:00:00Z`))
          ?.toISOString()
          .slice(0, 10) ?? null;
      // The search stops 732 days after the completion day: a 29 February rule then gives null (R11).
      const expected =
        found !== null && found <= addDays(day, 732) ? found : null;
      // rrule starts the anchor's week at dtstart, which moves BYSETPOS there (TD-chores-fixed-rules-F2).
      const anchorWeek =
        rule.startsWith("FREQ=WEEKLY") &&
        rule.includes("BYSETPOS") &&
        expected !== null &&
        mondayOf(expected) === mondayOf(since);
      if (!anchorWeek) {
        assert.equal(
          nextDay({ rule, since }, day),
          expected,
          `${rule} since ${since} done ${day}`,
        );
      }
    }
  }
});

test("a BYSETPOS beyond a month's days picks nothing in that month", () => {
  // January and April 2027 have five Fridays, February and March four.
  assert.equal(
    nextDay(
      { rule: "FREQ=MONTHLY;BYDAY=FR;BYSETPOS=-5", since: "2027-01-01" },
      "2027-01-01",
    ),
    "2027-04-02",
  );
});

test("a one-off chore has no next due day", () => {
  assert.equal(
    nextDueAt({ type: "once" }, new Date("2026-12-05T10:00:00Z"), TIME_ZONE),
    null,
  );
});
