import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseCreateChoreBody,
  parsePatchChoreBody,
} from "../src/validation/chores.js";

const TODAY = "2026-12-05";
const CONTEXT = {
  actions: ["vacuum"],
  applianceTypes: ["fridge"],
  members: { "member-1": { name: "Ana", role: "owner" } },
  today: TODAY,
};
const VALID = {
  title: "Water the plants",
  roomId: "kitchen",
  recurrence: { type: "elastic", everyDays: 7 },
};
const fieldsOf = (changes) =>
  parseCreateChoreBody({ ...VALID, ...changes }, CONTEXT).fields;

const recurrenceOf = (rule, changes = {}) =>
  parseCreateChoreBody(
    { ...VALID, recurrence: { type: "fixed", rule }, ...changes },
    CONTEXT,
  );

test("a fixed rule gets since, its first day from dueOn or today; a refused rule or elastic everyDays 0 names only recurrence", () => {
  assert.equal(
    recurrenceOf("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO", { dueOn: "2026-12-09" })
      .value.recurrence.since,
    "2026-12-14",
  );
  // TODAY is a Saturday, so a plain weekly rule repeats on Saturdays from today.
  assert.equal(recurrenceOf("FREQ=WEEKLY").value.recurrence.since, TODAY);
  const extra = {
    type: "fixed",
    rule: "FREQ=DAILY",
    since: "2020-01-01",
    x: 1,
  };
  assert.deepEqual(
    parseCreateChoreBody({ ...VALID, recurrence: extra }, CONTEXT).value
      .recurrence,
    { type: "fixed", rule: "FREQ=DAILY", since: TODAY },
  );
  for (const recurrence of [
    { type: "fixed", rule: "FREQ=HOURLY" },
    { type: "elastic", everyDays: 0 },
  ]) {
    assert.deepEqual(
      Object.keys(fieldsOf({ recurrence })),
      ["recurrence"],
      JSON.stringify(recurrence),
    );
  }
});

test("a 29 February rule starts on the next 29 February within 730 days, else is refused", () => {
  assert.equal(
    recurrenceOf("FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29").value.recurrence.since,
    "2028-02-29",
  );
  for (const [rule, changes] of [
    ["FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30", {}],
    ["FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29", { dueOn: "2028-03-01" }],
  ]) {
    assert.deepEqual(
      Object.keys(recurrenceOf(rule, changes).fields),
      ["recurrence"],
      rule,
    );
  }
});

test("rules that never match are refused quickly, by the first-day search", () => {
  const started = performance.now();
  for (const rule of [
    "FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30",
    "FREQ=DAILY;BYDAY=MO;BYSETPOS=2",
    "FREQ=WEEKLY;BYMONTH=2;BYMONTHDAY=30",
  ]) {
    assert.deepEqual(
      recurrenceOf(rule).fields,
      { recurrence: "The rule has no day in the next 730 days" },
      rule,
    );
  }
  // rrule took 1 to 10 s for each of these.
  assert.ok(performance.now() - started < 1000);
});

test("dueOn in the past or not a real day, and an assignee who is not a member, are refused", () => {
  for (const dueOn of ["2026-12-04", "2026-02-30", "2026-13-01"]) {
    assert.deepEqual(Object.keys(fieldsOf({ dueOn })), ["dueOn"], dueOn);
  }
  for (const assignee of ["constructor", "someone-else"]) {
    assert.deepEqual(
      Object.keys(fieldsOf({ assignee })),
      ["assignee"],
      assignee,
    );
  }
  assert.equal(
    parseCreateChoreBody(
      { ...VALID, dueOn: TODAY, assignee: "member-1" },
      CONTEXT,
    ).value.dueOn,
    TODAY,
  );
});

test("a patch body keeps only the given fields, with no defaults and its explicit nulls", () => {
  assert.deepEqual(parsePatchChoreBody({ minutes: 30 }, CONTEXT), {
    value: { minutes: 30 },
  });
  assert.deepEqual(
    parsePatchChoreBody({ assignee: null, applianceType: null }, CONTEXT),
    { value: { assignee: null, applianceType: null } },
  );
  assert.deepEqual(
    Object.keys(parsePatchChoreBody({ title: "", effort: 9 }, CONTEXT).fields),
    ["title", "effort"],
  );
});

test("a patch body with no patchable field is refused on body", () => {
  for (const body of [
    {},
    undefined,
    { nextDueAt: "2020-01-01", lastDoneAt: "2020-01-01" },
  ]) {
    assert.deepEqual(
      Object.keys(parsePatchChoreBody(body, CONTEXT).fields),
      ["body"],
      JSON.stringify(body),
    );
  }
});
