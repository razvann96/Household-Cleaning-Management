import { addDays } from "@/days.js";

// What a Today row can record, besides Done (D96, D102): the completion body and the Undo text.
export const POSTPONE_PRESETS = [
  { key: "tomorrow", days: 1 },
  { key: "in3", days: 3 },
  { key: "nextWeek", days: 7 },
];
export const MAX_POSTPONE_DAYS = 30; // the API's limit (completions-api)

// Days come from the plan's day, never from the browser clock (D100).
export const postponeRange = (day) => ({
  min: addDays(day, 1),
  max: addDays(day, MAX_POSTPONE_DAYS),
});

// The body of POST .../completions; minutes are never sent: the API's default applies.
export function completionBody(action, day, until) {
  if (action === "yesterday") {
    return { status: "done", on: addDays(day, -1) };
  }
  if (action === "postponed") {
    return { status: "postponed", until };
  }
  return { status: action }; // done | partial | skipped
}

// A day key read in UTC, the zone it was computed in, so the shown day cannot shift (D99).
export function formatDay(day, locale) {
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}

// The snackbar's key and params; a day only for Postpone, the one action with `until`.
export function noticeOf(action, until, locale) {
  const key = `today.notice.${action}`;
  return until
    ? { key, params: { day: formatDay(until, locale) } }
    : { key, params: {} };
}
