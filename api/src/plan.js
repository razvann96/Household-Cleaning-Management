import { DAY_MS, addDays, dayKey } from "./dates.js";
import { WEEKDAYS } from "./validation/users.js";
import { parseRule } from "./validation/rrule.js";

// The daily plan, pure (JS-8): the caller's due chores ranked and packed into today's time budget.
// An away period changes only what the plan shows, never a stored date.
const DEFAULT_BUDGET = 30; // minutes, for a member who has set no budget
const FALLBACK_PERIOD = 7; // days, for a one-off chore or a rule that no longer parses
const SPREAD_DAYS = 7; // the most days over which the chores missed while away come back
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

// Day keys compare as strings (DATA-9); no period, no away day.
const isAwayOn = (period, day) =>
  period !== undefined && period.from <= day && day <= period.to;

// The IDs of the caller's chores that fell due in [from, to] and are not released yet: after the
// return, chore i of n (due-day order, ties by ID) comes back on day to + 1 + floor(i × k / n).
// After to + k every chore is back, so an old period changes nothing.
function heldBack({ chores, uid, period, today, timezone }) {
  if (period === undefined || today <= period.to) {
    return new Set();
  }
  const k = Math.min(SPREAD_DAYS, daysLate(period.from, period.to) + 1);
  const missed = chores
    .filter((chore) => chore.assignee === uid && chore.nextDueAt !== null)
    .map((chore) => ({
      id: chore.id,
      due: dayKey(new Date(chore.nextDueAt), timezone),
    }))
    .filter(({ due }) => period.from <= due && due <= period.to)
    .sort((a, b) =>
      a.due < b.due ? -1 : a.due > b.due ? 1 : a.id < b.id ? -1 : 1,
    );
  const n = missed.length;
  return new Set(
    missed
      .filter((_, i) => addDays(period.to, 1 + Math.floor((i * k) / n)) > today)
      .map(({ id }) => id),
  );
}

// `chores` carry `due` (the chores-list shape); `completions` are today's, of every member;
// `today` is the household's day key; `absences` maps a uid (the caller or another assignee) to
// its away period { from, to }.
export function buildPlan({
  chores,
  completions,
  uid,
  timeBudget,
  today,
  timezone,
  absences = {},
}) {
  const weekday = WEEKDAYS[new Date(`${today}T00:00:00Z`).getUTCDay()];
  const budget = timeBudget?.[weekday] ?? DEFAULT_BUDGET;
  // minutes ?? 0, so one bad document cannot make `used` NaN.
  const used = completions
    .filter((completion) => completion.by.uid === uid)
    .reduce((sum, completion) => sum + (completion.minutes ?? 0), 0);
  const left = Math.max(0, budget - used);
  const period = absences[uid];
  if (isAwayOn(period, today)) {
    return {
      day: today,
      budget,
      used,
      left,
      chores: [],
      later: [],
      away: period,
    };
  }
  const held = heldBack({ chores, uid, period, today, timezone });
  // The chores of a member away today reach the others as shared chores.
  const candidates = chores.filter(
    (chore) =>
      (chore.due === "overdue" || chore.due === "today") &&
      !held.has(chore.id) &&
      ((chore.assignee ?? null) === null ||
        chore.assignee === uid ||
        isAwayOn(absences[chore.assignee], today)),
  );
  const packed = packChores(rankChores(candidates, today, timezone), left);
  return { day: today, budget, used, left, ...packed };
}
