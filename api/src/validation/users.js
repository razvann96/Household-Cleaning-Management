import { collect } from "./households.js";

// The stored keys of a time budget, in getUTCDay order, so a weekday number indexes it.
export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MAX_MINUTES = 600;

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

// The patchable profile fields; unknown fields are dropped (API-5).
export function parsePatchMeBody(body) {
  const { timeBudget } = body ?? {};
  if (timeBudget === undefined) {
    return { fields: { body: "Give a timeBudget" } };
  }
  return collect({ timeBudget: checkTimeBudget(timeBudget) });
}
