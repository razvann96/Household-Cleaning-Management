import { DAY_MS, dayKey } from "./dates.js";
import { WEEKDAYS } from "./validation/users.js";
import { parseRule } from "./validation/rrule.js";

// The daily plan, pure (JS-8): the caller's due chores ranked and packed into today's time budget.
const DEFAULT_BUDGET = 30; // minutes, for a member who has set no budget
const FALLBACK_PERIOD = 7; // days, for a one-off chore or a rule that no longer parses
const BASE = { DAILY: 1, WEEKLY: 7, MONTHLY: 30, YEARLY: 365 };

// The chore's period in days, which scales its lateness: 3 days late weighs more on a weekly chore.
export function periodDays(recurrence) {
  if (recurrence?.type === "elastic") {
    return recurrence.everyDays;
  }
  if (recurrence?.type !== "fixed") {
    return FALLBACK_PERIOD;
  }
  const parts = parseRule(recurrence.rule);
  // One bad stored rule must not break the whole plan.
  if (parts === null) {
    return FALLBACK_PERIOD;
  }
  // parseRule leaves INTERVAL out; the same regex as recurrence.js reads it.
  const interval = Number(
    /(?:^|;)INTERVAL=(\d+)/.exec(recurrence.rule)?.[1] ?? 1,
  );
  const days = BASE[parts.freq] * interval;
  const perWeek =
    parts.freq === "WEEKLY" && parts.byDay.length > 1 ? parts.byDay.length : 1;
  return Math.max(1, days / perWeek);
}

// Whole days between two day keys, read at UTC midnight, where every day has 24 hours (DATA-9).
const daysLate = (dueDay, today) =>
  Math.round((Date.parse(today) - Date.parse(dueDay)) / DAY_MS);

// A total order: priority, then the latest, then the shortest, then the ID (`<`, not localeCompare).
const byRank = (a, b) =>
  b.priority - a.priority ||
  b.late - a.late ||
  a.chore.minutes - b.chore.minutes ||
  (a.chore.id < b.chore.id ? -1 : a.chore.id > b.chore.id ? 1 : 0);

// [{ chore, late, priority }], highest priority first; priority = relative lateness × importance.
export function rankChores(candidates, today, timezone) {
  return candidates
    .map((chore) => {
      const late = daysLate(dayKey(new Date(chore.nextDueAt), timezone), today);
      const priority =
        ((late + 1) / periodDays(chore.recurrence)) * chore.importance;
      return { chore, late, priority };
    })
    .sort(byRank);
}

// Greedy, in rank order: a chore that does not fit goes to `later`, and a shorter one after it may fit.
export function packChores(ranked, left) {
  let remaining = left;
  const chores = [];
  const later = [];
  for (const { chore, priority } of ranked) {
    const entry = { ...chore, priority };
    if (chore.minutes <= remaining) {
      chores.push(entry);
      remaining -= chore.minutes;
    } else {
      later.push(entry);
    }
  }
  return { chores, later };
}

// `chores` carry `due` (the chores-list shape); `completions` are today's, of every member;
// `today` is the household's day key.
export function buildPlan({
  chores,
  completions,
  uid,
  timeBudget,
  today,
  timezone,
}) {
  const weekday = WEEKDAYS[new Date(`${today}T00:00:00Z`).getUTCDay()];
  const budget = timeBudget?.[weekday] ?? DEFAULT_BUDGET;
  // minutes ?? 0, so one bad document cannot make `used` NaN.
  const used = completions
    .filter((completion) => completion.by.uid === uid)
    .reduce((sum, completion) => sum + (completion.minutes ?? 0), 0);
  const left = Math.max(0, budget - used);
  const candidates = chores.filter(
    (chore) =>
      (chore.due === "overdue" || chore.due === "today") &&
      ((chore.assignee ?? null) === null || chore.assignee === uid),
  );
  const packed = packChores(rankChores(candidates, today, timezone), left);
  return { day: today, budget, used, left, ...packed };
}
