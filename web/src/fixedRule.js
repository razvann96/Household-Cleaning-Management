// The two fixed repeat rules the chore form edits: weekdays every 1 to 4 weeks, or one day of the
// month (-1 is the last day). Any other RRULE stays read-only (R7). Pure (JS-8); the API checks the
// rule again with its allow-list in api/src/validation/rrule.js.
export const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]; // Monday first
const PART = /^([A-Z]+)=([A-Z0-9,-]+)$/;
const MONTH_DAY = /^(-1|[1-9]|[12]\d|3[01])$/;
// 2024-01-01 is a Monday: the reference week for the weekday names.
const REFERENCE_MONDAY = Date.UTC(2024, 0, 1);
const DAY_MS = 24 * 60 * 60 * 1000;

const byWeek = (days) => WEEKDAYS.filter((day) => days.includes(day));

// { mode, weekdays, interval, monthDay } of a supported rule, else null.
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
  if (Object.keys(rest).length > 0 || !/^[1-4]$/.test(INTERVAL)) {
    return null;
  }
  const interval = Number(INTERVAL);
  const days = BYDAY?.split(",") ?? [];
  if (
    FREQ === "WEEKLY" &&
    BYMONTHDAY === undefined &&
    days.length > 0 &&
    days.every((day) => WEEKDAYS.includes(day)) &&
    new Set(days).size === days.length
  ) {
    return { mode: "weekly", weekdays: byWeek(days), interval, monthDay: null };
  }
  if (
    FREQ === "MONTHLY" &&
    BYDAY === undefined &&
    interval === 1 &&
    MONTH_DAY.test(BYMONTHDAY ?? "")
  ) {
    return {
      mode: "monthly",
      weekdays: [],
      interval: 1,
      monthDay: Number(BYMONTHDAY),
    };
  }
  return null;
}

// The canonical text: parts in the order FREQ, INTERVAL, BYDAY, weekdays Monday first and no
// INTERVAL=1, so the same schedule always gives the same text (R6).
export function buildRule({ mode, weekdays, interval, monthDay }) {
  if (mode === "monthly") {
    return `FREQ=MONTHLY;BYMONTHDAY=${monthDay}`;
  }
  const every = Number(interval) === 1 ? "" : `;INTERVAL=${interval}`;
  return `FREQ=WEEKLY${every};BYDAY=${byWeek(weekdays).join(",")}`;
}

// The fields a new fixed rule starts from: the weekday and the day of the month of the
// household's today (a day key, D29). Without today (only the dialog's first, unopened form):
// Monday and day 1.
export function defaultFixed(today) {
  if (!today) {
    return { mode: "weekly", weekdays: ["MO"], interval: 1, monthDay: 1 };
  }
  const date = new Date(`${today}T00:00:00Z`);
  const weekday = WEEKDAYS[(date.getUTCDay() + 6) % 7]; // getUTCDay: 0 is Sunday
  return {
    mode: "weekly",
    weekdays: [weekday],
    interval: 1,
    monthDay: date.getUTCDate(),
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

// The rule as text ("Every 2 weeks on Monday and Thursday"), or null for an unsupported rule.
export function fixedRuleText(rule, locale, t) {
  const fixed = parseFixedRule(rule);
  if (fixed === null) {
    return null;
  }
  if (fixed.mode === "monthly") {
    return fixed.monthDay === -1
      ? t("rooms.chore.fixedMonthlyLast")
      : t("rooms.chore.fixedMonthly", { day: fixed.monthDay });
  }
  const names = new Map(
    weekdayNames(locale).map((name) => [name.code, name.long]),
  );
  const days = new Intl.ListFormat(locale, { type: "conjunction" }).format(
    fixed.weekdays.map((code) => names.get(code)),
  );
  return t(
    "rooms.chore.fixedWeekly",
    { n: fixed.interval, days },
    fixed.interval,
  );
}
