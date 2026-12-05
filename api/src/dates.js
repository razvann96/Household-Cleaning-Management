// Building an Intl.DateTimeFormat is slow and a household creation calls startOfDay once per chore,
// so each kind keeps one formatter per time zone.
const dayFormatters = new Map();
const partsFormatters = new Map();

function formatterFor(cache, timeZone, options) {
  let formatter = cache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(options.locale, {
      ...options.format,
      timeZone,
    });
    cache.set(timeZone, formatter);
  }
  return formatter;
}

const DAY_FORMAT = {
  locale: "en-CA",
  format: { year: "numeric", month: "2-digit", day: "2-digit" },
};
const PARTS_FORMAT = {
  locale: "en-US",
  format: {
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  },
};

// The calendar day of an instant in a time zone, as YYYY-MM-DD ("en-CA" formats year-month-day),
// so two keys compare correctly with <, === and > (DATA-9).
export function dayKey(date, timeZone) {
  return formatterFor(dayFormatters, timeZone, DAY_FORMAT).format(date);
}

const DAY_MS = 24 * 60 * 60 * 1000;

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
  const parts = formatterFor(
    partsFormatters,
    timeZone,
    PARTS_FORMAT,
  ).formatToParts(instant);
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
