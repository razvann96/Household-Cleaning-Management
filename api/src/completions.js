import { dayKey, startOfDay } from "./dates.js";
import { nextDueAt } from "./recurrence.js";

const NOON_MS = 12 * 60 * 60 * 1000;

// The completion to store and the chore's schedule changes, from a parsed body (JS-8). `chore` is the
// stored chore with its `id` and `lastDoneAt`/`nextDueAt` as Date or null; `by` is { uid, name }.
export function buildCompletion({
  input: { status, on, minutes, until },
  chore,
  by,
  timezone,
  now,
}) {
  // Today keeps the real instant; an earlier day gets local noon, which stays on that day (DATA-9).
  const doneAt =
    on === dayKey(now, timezone)
      ? now
      : new Date(startOfDay(on, timezone).getTime() + NOON_MS);
  // A day before the latest completion only records: the schedule already moved past it (R6). This
  // holds for every status, so a late `postponed` keeps the current nextDueAt and ignores `until`.
  const lastDay = chore.lastDoneAt && dayKey(chore.lastDoneAt, timezone);
  const changes =
    lastDay && on < lastDay
      ? {}
      : scheduleFor(status, chore.recurrence, doneAt, until, timezone);
  const completion = {
    chore: { id: chore.id, title: chore.title },
    room: chore.room ?? null,
    by,
    status,
    doneAt,
    minutes: minutesFor(status, minutes, chore.minutes),
    // For completions-undo: the schedule before and the fields this completion wrote; never
    // returned (API-9).
    previous: { lastDoneAt: chore.lastDoneAt, nextDueAt: chore.nextDueAt },
    applied: changes,
  };
  return { completion, changes };
}

// The body's minutes when given, else the chore's (half of them for partial); none when not done.
function minutesFor(status, minutes, choreMinutes) {
  if (status === "done") {
    return minutes ?? choreMinutes;
  }
  return status === "partial" ? (minutes ?? Math.round(choreMinutes / 2)) : 0;
}

// A one-off chore gets null from nextDueAt (R12); a postponed one moves to `until`.
function scheduleFor(status, recurrence, doneAt, until, timezone) {
  switch (status) {
    case "done":
    case "partial":
      return {
        lastDoneAt: doneAt,
        nextDueAt: nextDueAt(recurrence, doneAt, timezone),
      };
    case "skipped":
      return { nextDueAt: nextDueAt(recurrence, doneAt, timezone) };
    default: // postponed
      return { nextDueAt: startOfDay(until, timezone) };
  }
}
