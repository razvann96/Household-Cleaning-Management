import { DAY_MS, addDays, dayKey } from "./dates.js";
import { nextOccurrenceDay } from "./recurrence.js";
import { parseRule } from "./validation/rrule.js";

// The household calendar, pure (JS-8): each chore's due days projected over a range of day keys from
// today on, from its stored next due day as if it were done on each due day (R3-R7).

// [{ day, id, title, room, assignee, minutes, importance, overdue? }] by day, then chore ID.
export function projectDue({ chores, from, to, today, timezone }) {
  const firstDay = from > today ? from : today; // no due days in the past (R7)
  if (firstDay > to) {
    return [];
  }
  const entries = [];
  for (const chore of chores) {
    if (chore.nextDueAt === null) {
      continue; // never scheduled (R6)
    }
    const dueDay = dayKey(new Date(chore.nextDueAt), timezone);
    const overdue = dueDay < today;
    const start = overdue ? today : dueDay; // an overdue chore counts from today (R7)
    for (const day of choreDays(chore.recurrence, start, firstDay, to)) {
      entries.push({
        day,
        ...pickFields(chore),
        ...(overdue && day === today && { overdue: true }),
      });
    }
  }
  return entries.sort(byDayThenId);
}

// Every completion with its local day, oldest first (R8).
export function withDay(completions, timezone) {
  return completions
    .map((completion) => ({
      ...completion,
      day: dayKey(new Date(completion.doneAt), timezone),
    }))
    .sort((a, b) => Date.parse(a.doneAt) - Date.parse(b.doneAt));
}

// Picked explicitly, so no stored field leaks into the answer (API-9).
const pickFields = ({ id, title, room, assignee, minutes, importance }) => ({
  id,
  title,
  room,
  assignee: assignee ?? null,
  minutes,
  importance,
});

const byDayThenId = (a, b) =>
  (a.day < b.day ? -1 : a.day > b.day ? 1 : 0) ||
  (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// The chore's due days in [firstDay, to], starting from its due day `start` (start >= today).
function choreDays(recurrence, start, firstDay, to) {
  const inRange = start >= firstDay && start <= to;
  switch (recurrence?.type) {
    case "once":
      return inRange ? [start] : []; // R6
    case "elastic":
      return elasticDays(start, recurrence.everyDays, firstDay, to); // R4
    case "fixed":
      return fixedDays(recurrence, start, firstDay, to, inRange); // R5
    default:
      return []; // an unknown type must not break the calendar
  }
}

// The first day >= firstDay in start, start + n, …: whole days between two day keys, read at UTC
// midnight, computed rather than walked, so a far `from` costs no more than a near one.
function elasticDays(start, everyDays, firstDay, to) {
  const gap = Math.round((Date.parse(firstDay) - Date.parse(start)) / DAY_MS);
  const skip = gap > 0 ? Math.ceil(gap / everyDays) * everyDays : 0;
  const days = [];
  for (
    let day = addDays(start, skip);
    day <= to;
    day = addDays(day, everyDays)
  ) {
    days.push(day);
  }
  return days;
}

// The due day, then the rule days after it. A rule stored without `since` is anchored on the due day,
// so jumping the cursor to `firstDay - 1` cannot change the days nextOccurrenceDay fills in or phases
// INTERVAL from; since <= start <= cursor, so its "return since" branch never fires.
function fixedDays(recurrence, start, firstDay, to, inRange) {
  // One bad stored rule must not make the calendar answer 500 (nextOccurrenceDay throws on it).
  if (parseRule(recurrence.rule) === null) {
    return [];
  }
  const anchored = { ...recurrence, since: recurrence.since ?? start };
  const days = inRange ? [start] : [];
  const dayBefore = addDays(firstDay, -1);
  let cursor = start > dayBefore ? start : dayBefore;
  for (
    let day = nextOccurrenceDay(anchored, cursor);
    day !== null && day <= to;
    day = nextOccurrenceDay(anchored, cursor)
  ) {
    days.push(day);
    cursor = day;
  }
  return days;
}
