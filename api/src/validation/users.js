import { checkLocale, collect } from "./households.js";

// The stored keys of a time budget, in getUTCDay order, so a weekday number indexes it.
export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MAX_MINUTES = 600;
const DIGEST_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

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

// The patchable profile fields, any non-empty subset; unknown fields are dropped (API-5).
// null is an error on its field: no value is ever unset.
export function parsePatchMeBody(body) {
  const { timeBudget, locale, digestTime } = body ?? {};
  const parsed = collect({
    timeBudget: timeBudget === undefined ? {} : checkTimeBudget(timeBudget),
    locale: checkLocale(locale), // undefined passes and is dropped by collect
    digestTime: digestTime === undefined ? {} : checkDigestTime(digestTime),
  });
  // Nothing valid left (an empty body or only unknown fields): nothing to write (API-5).
  if (parsed.value && Object.keys(parsed.value).length === 0) {
    return { fields: { body: "Give timeBudget, locale or digestTime" } };
  }
  return parsed;
}

// The UI language for a new profile; anything else is ignored, never a 400: sign-in must not fail on it.
export function parsePutMeBody(body) {
  const { locale } = body ?? {};
  return checkLocale(locale).error ? undefined : locale;
}
