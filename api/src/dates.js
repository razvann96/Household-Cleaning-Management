// Building an Intl.DateTimeFormat is slow and creating a household calls startOfDay once per chore,
// so one formatter per locale and zone is kept; each locale here is used with one set of options.
const formatters = new Map();
function formatter(locale, options) {
  const key = `${locale}|${options.timeZone}`;
  if (!formatters.has(key)) {
    formatters.set(key, new Intl.DateTimeFormat(locale, options));
  }
  return formatters.get(key);
}

// The calendar day of an instant in a time zone, as YYYY-MM-DD ("en-CA" formats year-month-day),
// so two keys compare correctly with <, === and > (DATA-9).
export function dayKey(date, timeZone) {
  return formatter("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export const DAY_MS = 24 * 60 * 60 * 1000;

// Arithmetic on the day key in UTC, where every day has 24 hours, so a summer-time change cannot shift it.
export function addDays(day, n) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

// The instant of local 00:00 on a calendar day in a time zone.
export function startOfDay(day, timeZone) {
  const utcMidnight = Date.parse(`${day}T00:00:00Z`);
  const guess = utcMidnight - zoneOffset(utcMidnight, timeZone);
  // Re-read at the guess: on a change day the offset at UTC midnight can differ from the one at local midnight.
  return new Date(utcMidnight - zoneOffset(guess, timeZone));
}

// The zone's offset from UTC in ms at an instant: its local wall-clock time read as if it were UTC, minus the instant.
function zoneOffset(instant, timeZone) {
  const parts = formatter("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(instant);
  const value = (type) =>
    Number(parts.find((part) => part.type === type).value);
  const wallClock = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour"),
    value("minute"),
    value("second"),
  );
  return wallClock - Math.floor(instant / 1000) * 1000;
}

// "overdue" | "today" | "upcoming"; null for a chore that was never scheduled.
export function dueState(nextDueAt, now, timeZone) {
  if (nextDueAt === null) {
    return null;
  }
  const due = dayKey(nextDueAt, timeZone);
  const today = dayKey(now, timeZone);
  if (due < today) {
    return "overdue";
  }
  return due === today ? "today" : "upcoming";
}
