// Day keys (YYYY-MM-DD) in the household's zone, as api/src/dates.js and api/src/validation/chores.js:
// the web checks a due day with the API's rules (VUE-7). Always called with a zone, never the browser's (D29).
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

// The calendar day of an instant in a time zone ("en-CA" formats year-month-day), so two keys
// compare correctly with <, === and > (DATA-9).
export function todayIn(timeZone, now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

// Arithmetic on the day key in UTC, where every day has 24 hours, so a summer-time change cannot shift it.
export function addDays(day, n) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

// A real calendar day: an engine may roll 2026-02-30 over to March 2, so the key must survive a round trip.
export function isDay(text) {
  return (
    typeof text === "string" &&
    DAY_PATTERN.test(text) &&
    !Number.isNaN(Date.parse(`${text}T00:00:00Z`)) &&
    addDays(text, 0) === text
  );
}
