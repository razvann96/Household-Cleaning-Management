// rrule is a CommonJS bundle without an exports map: Node guarantees only the default import.
import rrule from "rrule";
import { addDays, dayKey, startOfDay } from "./dates.js";

const { RRule } = rrule;

// The local midnight of the next due day after `after`, in the household's time zone (DATA-9);
// null when a fixed rule has no more occurrences, and always for a one-off chore.
export function nextDueAt(recurrence, after, timeZone) {
  const day = dayKey(after, timeZone);
  if (recurrence.type === "elastic") {
    return startOfDay(addDays(day, recurrence.everyDays), timeZone);
  }
  if (recurrence.type === "fixed") {
    const next = nextOccurrenceDay(recurrence, day);
    return next === null ? null : startOfDay(next, timeZone);
  }
  if (recurrence.type === "once") {
    return null;
  }
  throw new Error(`Unknown recurrence type: ${recurrence.type}`);
}

// No tzid: rrule's results with one depend on the machine's time zone. The rule runs on floating days
// instead, where a UTC-midnight date stands for a local calendar day.
const floating = (day) => new Date(`${day}T00:00:00Z`);
const dayOf = (date) => date.toISOString().slice(0, 10);

// With `since`, rrule counts INTERVAL from it, so a two-weekly rule keeps its phase. Without it
// (catalog and seed rules, all INTERVAL 1) the rule starts at the day, as before.
function nextOccurrenceDay({ rule, since }, day) {
  const dtstart = floating(since ?? day);
  const next = new RRule({ ...RRule.parseString(rule), dtstart }).after(
    floating(day),
  ); // strictly after the day
  return next === null ? null : dayOf(next);
}

const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"]; // getUTCDay order
const DAY_MS = 24 * 60 * 60 * 1000;

const daysInMonth = (date) =>
  new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();

// The first day from `fromDay` to `toDay`, both included, that the rule selects with INTERVAL 1; null when
// none. Hand-written because rrule walks periods up to the year 9999 when no day matches (SEC-9). Here
// the walk stops after `toDay`: about 1,100 days at most for a 731-day window. `parts` comes from parseRule.
export function firstRuleDay(parts, fromDay, toDay) {
  const rule = withDefaults(parts, floating(fromDay));
  // MONTHLY and YEARLY periods are whole, so BYSETPOS counts from the 1st; rrule starts a week at dtstart.
  let start = periodStart(rule.freq, fromDay);
  while (start <= toDay) {
    const end = periodEnd(rule.freq, start);
    const days = daysBetween(start, end).filter((day) =>
      selects(rule, floating(day)),
    );
    const picked =
      rule.bySetPos.length === 0 ? days : pickPositions(days, rule.bySetPos);
    const first = picked.find((day) => day >= fromDay && day <= toDay);
    if (first !== undefined) {
      return first;
    }
    start = addDays(end, 1);
  }
  return null;
}

// rrule's fill-in: with no BYDAY and no BYMONTHDAY, the start day gives the missing field.
function withDefaults(parts, date) {
  if (parts.byDay.length > 0 || parts.byMonthDay.length > 0) {
    return parts;
  }
  const weekday = { n: 0, weekday: WEEKDAYS[date.getUTCDay()] };
  const monthDay = [date.getUTCDate()];
  const month =
    parts.byMonth.length > 0 ? parts.byMonth : [date.getUTCMonth() + 1];
  switch (parts.freq) {
    case "WEEKLY":
      return { ...parts, byDay: [weekday] };
    case "MONTHLY":
      return { ...parts, byMonthDay: monthDay };
    case "YEARLY":
      return { ...parts, byMonthDay: monthDay, byMonth: month };
    default:
      return parts;
  }
}

function periodStart(freq, day) {
  if (freq === "MONTHLY") {
    return `${day.slice(0, 7)}-01`;
  }
  return freq === "YEARLY" ? `${day.slice(0, 4)}-01-01` : day;
}

// DAILY the day, WEEKLY the next Sunday (or the day itself), MONTHLY the month's last day, YEARLY 31 December.
function periodEnd(freq, start) {
  const date = floating(start);
  switch (freq) {
    case "WEEKLY":
      return addDays(start, (7 - date.getUTCDay()) % 7);
    case "MONTHLY":
      return `${start.slice(0, 7)}-${daysInMonth(date)}`;
    case "YEARLY":
      return `${start.slice(0, 4)}-12-31`;
    default:
      return start;
  }
}

function daysBetween(start, end) {
  const days = [];
  for (let day = start; day <= end; day = addDays(day, 1)) {
    days.push(day);
  }
  return days;
}

// 1 the first, -1 the last; a position out of range picks nothing.
function pickPositions(days, positions) {
  const picked = positions
    .map((position) => (position > 0 ? days[position - 1] : days.at(position)))
    .filter((day) => day !== undefined);
  return [...new Set(picked)].sort();
}

// Every present part must hold. BYMONTHDAY values are alternatives; plain and ordinal BYDAY values are
// two separate filters that both apply, as in rrule (FREQ=MONTHLY;BYDAY=FR,1FR is the first Friday).
function selects(rule, date) {
  if (
    rule.byMonth.length > 0 &&
    !rule.byMonth.includes(date.getUTCMonth() + 1)
  ) {
    return false;
  }
  if (
    rule.byMonthDay.length > 0 &&
    !rule.byMonthDay.some((n) => monthDayMatches(n, date))
  ) {
    return false;
  }
  const weekday = WEEKDAYS[date.getUTCDay()];
  const plain = rule.byDay.filter(({ n }) => n === 0);
  const ordinal = rule.byDay.filter(({ n }) => n !== 0);
  // An ordinal counts in the month, except for YEARLY without BYMONTH, where it counts in the year.
  const inYear = rule.freq === "YEARLY" && rule.byMonth.length === 0;
  return (
    (plain.length === 0 || plain.some((day) => day.weekday === weekday)) &&
    (ordinal.length === 0 ||
      ordinal.some(
        (day) => day.weekday === weekday && isNth(day.n, date, inYear),
      ))
  );
}

// n > 0 the day of the month, n < 0 from the month's end (-1 the last day).
function monthDayMatches(n, date) {
  const day = date.getUTCDate();
  return n > 0 ? day === n : day === daysInMonth(date) + n + 1;
}

// Whether the date is the nth of its weekday in its month or year, from the end when n < 0.
function isNth(n, date, inYear) {
  const year = date.getUTCFullYear();
  const first = inYear
    ? Date.UTC(year, 0, 1)
    : Date.UTC(year, date.getUTCMonth(), 1);
  const length = inYear
    ? (Date.UTC(year + 1, 0, 1) - first) / DAY_MS
    : daysInMonth(date);
  const position = (date.getTime() - first) / DAY_MS + 1;
  return n > 0
    ? Math.ceil(position / 7) === n
    : Math.ceil((length - position + 1) / 7) === -n;
}
