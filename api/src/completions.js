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

// Integer shares of `total`, in proportion to `weights`, that add up to `total` (largest remainder).
// All weights 0 split equally. The remainders share the denominator, so integers compare them exactly;
// ties go to the earlier weight.
export function splitMinutes(total, weights) {
  const used = weights.every((weight) => weight === 0)
    ? weights.map(() => 1)
    : weights;
  const sum = used.reduce((a, b) => a + b, 0);
  const shares = used.map((weight) => Math.floor((total * weight) / sum));
  let left = total - shares.reduce((a, b) => a + b, 0);
  const order = used
    .map((weight, index) => ({ index, remainder: (total * weight) % sum }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of order) {
    if (left === 0) {
      break;
    }
    shares[index] += 1;
    left -= 1;
  }
  return shares;
}

// The completions of a room on `day` (JS-8): `chores` are the stored chores still to record, in list
// order; `entries` give each one's status. A given `minutes` total is split over the done chores by
// their own minutes; without it each done chore counts its own. Skipped chores always count 0.
export function buildRoomCompletions({
  entries,
  minutes,
  chores,
  by,
  day,
  timezone,
  now,
}) {
  const statusOf = new Map(entries.map(({ id, status }) => [id, status]));
  const done = chores.filter((chore) => statusOf.get(chore.id) === "done");
  const shares =
    minutes === undefined
      ? new Map()
      : new Map(
          splitMinutes(
            minutes,
            done.map((chore) => chore.minutes ?? 0),
          ).map((share, index) => [done[index].id, share]),
        );
  return chores.map((chore) =>
    buildCompletion({
      input: {
        status: statusOf.get(chore.id),
        on: day,
        minutes: shares.get(chore.id),
      },
      chore,
      by,
      timezone,
      now,
    }),
  );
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
