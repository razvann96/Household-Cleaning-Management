import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, dueState, startOfDay } from "../src/dates.js";
import { buildPlan, packChores, periodDays, rankChores } from "../src/plan.js";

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

// Away periods: the caller ME and another member OTHER; a two-day period on 1–2 December.
const ME = "me";
const OTHER = "other";
const AWAY = { from: "2026-12-01", to: "2026-12-02" };
// A chore due on a day key, assigned to someone or shared.
const dueOn = (id, day, assignee = null) =>
  chore(id, {
    assignee,
    recurrence: elastic(7),
    nextDueAt: startOfDay(day, ZONE).toISOString(),
  });
// buildPlan on a given day, with each chore's `due` as the route computes it.
const planOn = (today, chores, absences) =>
  buildPlan({
    chores: chores.map((entry) => ({
      ...entry,
      due: dueState(new Date(entry.nextDueAt), startOfDay(today, ZONE), ZONE),
    })),
    completions: [],
    uid: ME,
    timeBudget: undefined,
    today,
    timezone: ZONE,
    absences,
  });
const planIds = ({ chores, later }) =>
  [...chores, ...later].map(({ id }) => id).sort();

test("buildPlan gives an away caller an empty plan with the period and the budget", () => {
  const chores = [
    dueOn("shared", "2026-12-01"),
    dueOn("mine", "2026-12-01", ME),
  ];

  const plan = planOn("2026-12-02", chores, { [ME]: AWAY });

  assert.deepEqual(plan, {
    day: "2026-12-02",
    budget: 30,
    used: 0,
    left: 30,
    chores: [],
    later: [],
    away: AWAY,
  });
});

test("buildPlan shares an away member's due chore on an away day, and not the day after", () => {
  const chores = [dueOn("theirs", "2026-12-01", OTHER)];
  const absences = { [OTHER]: AWAY };

  assert.deepEqual(planIds(planOn("2026-12-02", chores, absences)), ["theirs"]);
  assert.deepEqual(planIds(planOn("2026-12-03", chores, absences)), []);
});

test("buildPlan spreads the chores missed while away over k days, in due order with ID ties", () => {
  const chores = [
    dueOn("d", "2026-12-01", ME),
    dueOn("a", "2026-12-02", ME),
    dueOn("c", "2026-12-02", ME),
    dueOn("b", "2026-12-01", ME),
  ];
  const absences = { [ME]: AWAY };

  assert.deepEqual(planIds(planOn("2026-12-03", chores, absences)), ["b", "d"]);
  assert.deepEqual(planIds(planOn("2026-12-04", chores, absences)), [
    "a",
    "b",
    "c",
    "d",
  ]);
});

test("buildPlan keeps a chore due before the period, and an old period changes nothing", () => {
  const chores = [
    dueOn("before", "2026-11-28", ME),
    dueOn("missed", "2026-12-02", ME),
    dueOn("shared", "2026-12-01"),
  ];
  const absences = { [ME]: AWAY };

  assert.ok(planIds(planOn("2026-12-03", chores, absences)).includes("before"));
  // to = 2 December is 10 days before the 12th.
  assert.deepEqual(
    planOn("2026-12-12", chores, absences),
    planOn("2026-12-12", chores, {}),
  );
});
