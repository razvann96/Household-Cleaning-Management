import { test } from "node:test";
import assert from "node:assert/strict";
import { projectDue } from "../src/calendar.js";
import { addDays, startOfDay } from "../src/dates.js";

const ZONE = "Europe/Bucharest";
const TODAY = "2026-12-05"; // a Saturday
const day = (offset) => addDays(TODAY, offset);
const dueAt = (offset) => startOfDay(day(offset), ZONE).toISOString();
const chore = (id, fields) => ({
  id,
  title: id,
  room: { id: "kitchen", name: "Kitchen" },
  assignee: null,
  minutes: 10,
  importance: 2,
  effort: 2,
  notify: "digest",
  nextDueAt: dueAt(0),
  ...fields,
});
const project = (chores, from, to) =>
  projectDue({ chores, from, to, today: TODAY, timezone: ZONE });
const daysOf = (entries, id) =>
  entries.filter((entry) => entry.id === id).map((entry) => entry.day);

test("projectDue repeats an elastic chore every everyDays from its due day, also from a later from (R4)", () => {
  const weekly = chore("weekly", {
    recurrence: { type: "elastic", everyDays: 7 },
    nextDueAt: dueAt(2),
  });

  const all = project([weekly], day(2), day(22));
  assert.deepEqual(daysOf(all, "weekly"), [day(2), day(9), day(16)]);
  assert.deepEqual(Object.keys(all[0]).sort(), [
    "assignee",
    "day",
    "id",
    "importance",
    "minutes",
    "room",
    "title",
  ]);
  assert.deepEqual(daysOf(project([weekly], day(12), day(22)), "weekly"), [
    day(16),
  ]);
});

test("projectDue puts a fixed chore on each of its rule days in the range (R5)", () => {
  const monday = day(2); // 2026-12-07
  const mondays = chore("mondays", {
    recurrence: { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=MO" },
    nextDueAt: dueAt(2),
  });

  assert.deepEqual(
    daysOf(project([mondays], monday, addDays(monday, 13)), "mondays"),
    [monday, addDays(monday, 7)],
  );
});

test("projectDue shows a one-off chore once, skips a never-due chore and a refused rule (R6)", () => {
  const entries = project(
    [
      chore("once", { recurrence: { type: "once" }, nextDueAt: dueAt(3) }),
      chore("never", {
        recurrence: { type: "elastic", everyDays: 7 },
        nextDueAt: null,
      }),
      chore("bad-rule", {
        recurrence: { type: "fixed", rule: "FREQ=HOURLY" },
      }),
    ],
    TODAY,
    day(20),
  );

  assert.deepEqual(
    entries.map(({ id, day: due }) => [id, due]),
    [["once", day(3)]],
  );
});

test("projectDue moves an overdue chore to today, marked overdue, and counts on from today (R7)", () => {
  const late = chore("late", {
    recurrence: { type: "elastic", everyDays: 3 },
    nextDueAt: dueAt(-1),
  });

  const entries = project([late], day(-5), day(6));
  assert.deepEqual(
    entries.map(({ day: due, overdue }) => [due, overdue]),
    [
      [TODAY, true],
      [day(3), undefined],
      [day(6), undefined],
    ],
  );
});
