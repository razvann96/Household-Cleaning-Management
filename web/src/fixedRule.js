// The fixed repeat rules the chore form edits: weekdays every 1 to 4 weeks, or every 1 to 12
// months on one day of the month (-1 is the last day) or on the nth weekday (1st to 4th, -1 the
// last). Any other RRULE stays read-only (R6). Pure (JS-8); the API checks the rule again with its
// allow-list in api/src/validation/rrule.js.
export const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]; // Monday first
export const MAX_WEEK_INTERVAL = 4;
export const MAX_MONTH_INTERVAL = 12;
const PART = /^([A-Z]+)=([A-Z0-9,-]+)$/;
const MONTH_DAY = /^(-1|[1-9]|[12]\d|3[01])$/;
const ORDINAL_DAY = /^(-1|[1-4])(MO|TU|WE|TH|FR|SA|SU)$/; // no lists, no 5th (R6)
const ORDINAL_NAMES = new Map([
  [1, "first"],
  [2, "second"],
  [3, "third"],
  [4, "fourth"],
  [-1, "last"],
]);
export const ORDINALS = [...ORDINAL_NAMES.keys()];
export const ordinalKey = (n) => `rooms.chore.ordinal.${ORDINAL_NAMES.get(n)}`;
// 2024-01-01 is a Monday: the reference week for the weekday names.
const REFERENCE_MONDAY = Date.UTC(2024, 0, 1);
const DAY_MS = 24 * 60 * 60 * 1000;

const byWeek = (days) => WEEKDAYS.filter((day) => days.includes(day));

// The monthly shapes: the nth weekday (BYDAY=2TU) or one day of the month (BYMONTHDAY=15).
function parseMonthly(interval, BYDAY, BYMONTHDAY) {
  const nth = BYMONTHDAY === undefined ? ORDINAL_DAY.exec(BYDAY ?? "") : null;
  if (nth !== null) {
    return {
      mode: "monthly",
      monthlyKind: "weekday",
      interval,
      ordinal: Number(nth[1]),
      weekday: nth[2],
    };
  }
  return BYDAY === undefined && MONTH_DAY.test(BYMONTHDAY ?? "")
    ? {
        mode: "monthly",
        monthlyKind: "day",
        interval,
        monthDay: Number(BYMONTHDAY),
      }
    : null;
}

// The fields of a supported rule's shape only, so the form can lay them over its defaults; else null.
export function parseFixedRule(rule) {
  const parts = new Map();
  for (const part of String(rule ?? "").split(";")) {
    const match = PART.exec(part);
    if (match === null || parts.has(match[1])) {
      return null;
    }
    parts.set(match[1], match[2]);
  }
  const {
    FREQ,
    INTERVAL = "1",
    BYDAY,
    BYMONTHDAY,
    ...rest
  } = Object.fromEntries(parts);
  if (Object.keys(rest).length > 0 || !/^([1-9]|1[0-2])$/.test(INTERVAL)) {
    return null;
  }
  const interval = Number(INTERVAL);
  const days = BYDAY?.split(",") ?? [];
  if (
    FREQ === "WEEKLY" &&
    interval <= MAX_WEEK_INTERVAL &&
    BYMONTHDAY === undefined &&
    days.length > 0 &&
    days.every((day) => WEEKDAYS.includes(day)) &&
    new Set(days).size === days.length
  ) {
    return { mode: "weekly", weekdays: byWeek(days), interval };
  }
  return FREQ === "MONTHLY" ? parseMonthly(interval, BYDAY, BYMONTHDAY) : null;
}

// The canonical text: parts in the order FREQ, INTERVAL, BYDAY or BYMONTHDAY, weekdays Monday first
// and no INTERVAL=1, so the same schedule always gives the same text (R5).
export function buildRule({
  mode,
  weekdays,
  interval,
  monthlyKind,
  monthDay,
  ordinal,
  weekday,
}) {
  const every = Number(interval) === 1 ? "" : `;INTERVAL=${interval}`;
  if (mode === "monthly") {
    const day =
      monthlyKind === "weekday"
        ? `BYDAY=${ordinal}${weekday}`
        : `BYMONTHDAY=${monthDay}`;
    return `FREQ=MONTHLY${every};${day}`;
  }
  return `FREQ=WEEKLY${every};BYDAY=${byWeek(weekdays).join(",")}`;
}

// The fields a new fixed rule starts from, all from the household's today (a day key, D29, R4): its
// weekday, its day of the month and its week of the month (days 29 to 31: the last). Without today
// (only the dialog's first, unopened form): 2024-01-01, a Monday and day 1.
export function defaultFixed(today) {
  const date = new Date(`${today || "2024-01-01"}T00:00:00Z`);
  const weekday = WEEKDAYS[(date.getUTCDay() + 6) % 7]; // getUTCDay: 0 is Sunday
  const day = date.getUTCDate();
  return {
    mode: "weekly",
    weekdays: [weekday],
    interval: 1,
    monthlyKind: "day",
    monthDay: day,
    ordinal: day >= 29 ? -1 : Math.ceil(day / 7),
    weekday,
  };
}

// [{ code, short, long }], Monday first, in the locale's language.
export function weekdayNames(locale) {
  const format = (weekday) =>
    new Intl.DateTimeFormat(locale, { weekday, timeZone: "UTC" });
  const short = format("short");
  const long = format("long");
  return WEEKDAYS.map((code, index) => {
    const date = new Date(REFERENCE_MONDAY + index * DAY_MS);
    return { code, short: short.format(date), long: long.format(date) };
  });
}

const longNames = (locale) =>
  new Map(weekdayNames(locale).map((name) => [name.code, name.long]));

// "Every 3 months on the second Tuesday", "Monthly on day 15".
function monthlyText(fixed, locale, t) {
  const n = fixed.interval;
  if (fixed.monthlyKind === "weekday") {
    const ordinal = t(ordinalKey(fixed.ordinal));
    const weekday = longNames(locale).get(fixed.weekday);
    return t("rooms.chore.fixedMonthlyWeekday", { n, ordinal, weekday }, n);
  }
  return fixed.monthDay === -1
    ? t("rooms.chore.fixedMonthlyLast", { n }, n)
    : t("rooms.chore.fixedMonthly", { n, day: fixed.monthDay }, n);
}

// The rule as text ("Every 2 weeks on Monday and Thursday"), or null for an unsupported rule.
export function fixedRuleText(rule, locale, t) {
  const fixed = parseFixedRule(rule);
  if (fixed === null) {
    return null;
  }
  if (fixed.mode === "monthly") {
    return monthlyText(fixed, locale, t);
  }
  const names = longNames(locale);
  const days = new Intl.ListFormat(locale, { type: "conjunction" }).format(
    fixed.weekdays.map((code) => names.get(code)),
  );
  return t(
    "rooms.chore.fixedWeekly",
    { n: fixed.interval, days },
    fixed.interval,
  );
}
