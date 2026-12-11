import { addDays } from "../dates.js";
import { ID_PATTERN } from "../db/firestore.js";
import { isDay } from "./chores.js";
import { checkLocale, collect } from "./households.js";

// The stored keys of a time budget, in getUTCDay order, so a weekday number indexes it.
export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MAX_MINUTES = 600;
const DIGEST_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_AWAY_DAYS = 90; // the longest period, both ends included
const MAX_AWAY_AHEAD = 365; // days from today to the latest start
// The names of web/src/theme.js; the API cannot import the web module.
const PALETTES = ["teal", "sage", "lavender"];
const MODES = ["light", "dark", "system"];

// All seven days, whole minutes in range; a rebuilt object in fixed key order, never the input (SEC-9).
function checkTimeBudget(input) {
  const error = `Give whole minutes from 0 to ${MAX_MINUTES} for each of mon, tue, wed, thu, fri, sat, sun`;
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return { error };
  }
  const valid =
    Object.keys(input).length === WEEKDAYS.length &&
    WEEKDAYS.every(
      (day) =>
        Object.hasOwn(input, day) &&
        Number.isInteger(input[day]) &&
        input[day] >= 0 &&
        input[day] <= MAX_MINUTES,
    );
  return valid
    ? { value: Object.fromEntries(WEEKDAYS.map((day) => [day, input[day]])) }
    : { error };
}

// The type check first, so the pattern never runs on a non-string (SEC-9).
function checkDigestTime(value) {
  return typeof value === "string" && DIGEST_TIME.test(value)
    ? { value }
    : { error: "Give a time as HH:MM, from 00:00 to 23:59" };
}

// An away period { from, to } of real days, or null to clear it; `today` is the UTC day key, as the
// profile has no time zone. A rebuilt object, never the input (SEC-9).
function checkAway(input, today) {
  if (input === null) {
    return { value: null };
  }
  const error = `Give from and to as YYYY-MM-DD, at most ${MAX_AWAY_DAYS} days, not ended before yesterday and starting within ${MAX_AWAY_AHEAD} days`;
  if (typeof input !== "object" || Array.isArray(input)) {
    return { error };
  }
  const { from, to } = input;
  // isDay before addDays, so an impossible day never reaches the arithmetic.
  const valid =
    Object.keys(input).length === 2 &&
    Object.hasOwn(input, "from") &&
    Object.hasOwn(input, "to") &&
    isDay(from) &&
    isDay(to) &&
    to >= from &&
    to <= addDays(from, MAX_AWAY_DAYS - 1) &&
    to >= addDays(today, -1) &&
    from <= addDays(today, MAX_AWAY_AHEAD);
  return valid ? { value: { from, to } } : { error };
}

// Quiet hours { from, to } as HH:MM, from inclusive, to exclusive; from after to crosses midnight.
// null clears them. A rebuilt object, never the input (SEC-9).
function checkQuietHours(input) {
  if (input === null) {
    return { value: null };
  }
  const error =
    "Give from and to as different HH:MM times, from 00:00 to 23:59";
  if (typeof input !== "object" || Array.isArray(input)) {
    return { error };
  }
  const { from, to } = input;
  const valid =
    Object.keys(input).length === 2 &&
    Object.hasOwn(input, "from") &&
    Object.hasOwn(input, "to") &&
    !checkDigestTime(from).error &&
    !checkDigestTime(to).error &&
    from !== to;
  return valid ? { value: { from, to } } : { error };
}

// Exactly { palette, mode }, both known names; a rebuilt object, never the input (SEC-9).
function checkTheme(input) {
  const error = `Give palette (${PALETTES.join(", ")}) and mode (${MODES.join(", ")})`;
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return { error };
  }
  const { palette, mode } = input;
  // includes on a non-string is false, so no type check is needed before it.
  const valid =
    Object.keys(input).length === 2 &&
    Object.hasOwn(input, "palette") &&
    Object.hasOwn(input, "mode") &&
    PALETTES.includes(palette) &&
    MODES.includes(mode);
  return valid ? { value: { palette, mode } } : { error };
}

// The type check first, so the pattern never runs on a non-string (SEC-9). Membership is checked
// by the store, in the transaction that writes it (R3).
function checkHouseholdId(value) {
  return typeof value === "string" && ID_PATTERN.test(value)
    ? { value }
    : { error: "Give the ID of one of your households" };
}

// The patchable profile fields, any non-empty subset; unknown fields are dropped (API-5).
// null is an error on every field except away and quietHours, where it clears them; the theme is not clearable.
export function parsePatchMeBody(body, { today }) {
  const {
    timeBudget,
    locale,
    digestTime,
    away,
    quietHours,
    theme,
    currentHouseholdId,
  } = body ?? {};
  const parsed = collect({
    timeBudget: timeBudget === undefined ? {} : checkTimeBudget(timeBudget),
    locale: checkLocale(locale), // undefined passes and is dropped by collect
    digestTime: digestTime === undefined ? {} : checkDigestTime(digestTime),
    away: away === undefined ? {} : checkAway(away, today),
    quietHours: quietHours === undefined ? {} : checkQuietHours(quietHours),
    theme: theme === undefined ? {} : checkTheme(theme),
    currentHouseholdId:
      currentHouseholdId === undefined
        ? {}
        : checkHouseholdId(currentHouseholdId),
  });
  // Nothing valid left (an empty body or only unknown fields): nothing to write (API-5).
  if (parsed.value && Object.keys(parsed.value).length === 0) {
    return {
      fields: {
        body: "Give timeBudget, locale, digestTime, away, quietHours, theme or currentHouseholdId",
      },
    };
  }
  return parsed;
}

// The UI language for a new profile; anything else is ignored, never a 400: sign-in must not fail on it.
export function parsePutMeBody(body) {
  const { locale } = body ?? {};
  return checkLocale(locale).error ? undefined : locale;
}
