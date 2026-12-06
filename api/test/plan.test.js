import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, startOfDay } from "../src/dates.js";
import { packChores, periodDays, rankChores } from "../src/plan.js";

const ZONE = "Europe/Bucharest";
const TODAY = "2026-12-05";
const dueAt = (offset) =>
  startOfDay(addDays(TODAY, offset), ZONE).toISOString();
const elastic = (everyDays) => ({ type: "elastic", everyDays });
const chore = (id, fields) => ({ id, minutes: 10, importance: 2, ...fields });

test("periodDays scales weekly days, intervals, elastic days and one-off chores", () => {
  const fixed = (rule) => ({ type: "fixed", rule });

  assert.equal(periodDays(fixed("FREQ=WEEKLY;BYDAY=MO,TH")), 3.5);
  assert.equal(periodDays(fixed("FREQ=MONTHLY;INTERVAL=2")), 60);
  assert.equal(periodDays(elastic(10)), 10);
  assert.equal(periodDays({ type: "once" }), 7);
});

test("rankChores puts the relatively later chore first, then the one more days late", () => {
  const weekly = chore("weekly", {
    recurrence: elastic(7),
    nextDueAt: dueAt(-3),
  });
  const monthly = chore("monthly", {
    recurrence: elastic(30),
    nextDueAt: dueAt(-3),
  });

  const byPeriod = rankChores([monthly, weekly], TODAY, ZONE);
  assert.deepEqual(
    byPeriod.map(({ chore: { id }, late }) => [id, late]),
    [
      ["weekly", 3],
      ["monthly", 3],
    ],
  );

  // (0 + 1) / 7 and (1 + 1) / 14: the same priority.
  const dueToday = chore("a-today", {
    recurrence: elastic(7),
    nextDueAt: dueAt(0),
  });
  const lateByOne = chore("b-late", {
    recurrence: elastic(14),
    nextDueAt: dueAt(-1),
  });
  const tied = rankChores([dueToday, lateByOne], TODAY, ZONE);
  assert.equal(tied[0].priority, tied[1].priority);
  assert.deepEqual(
    tied.map(({ chore: { id } }) => id),
    ["b-late", "a-today"],
  );
});

test("packChores fills the minutes left in rank order and moves what does not fit to later", () => {
  const ranked = [15, 10, 5].map((minutes, index) => ({
    chore: chore(`c${index}`, { minutes }),
    late: 0,
    priority: 3 - index,
  }));

  const { chores, later } = packChores(ranked, 20);

  assert.deepEqual(
    chores.map(({ minutes }) => minutes),
    [15, 5],
  );
  assert.deepEqual(
    later.map(({ minutes }) => minutes),
    [10],
  );
  assert.equal(chores[0].priority, 3);
  assert.equal(chores[0].late, undefined);
});
