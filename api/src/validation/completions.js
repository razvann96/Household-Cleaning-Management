// The request body for completing a chore (API-5, SEC-9): { value: { status, on, minutes?, until? } }
// with the defaults applied, or { fields }; unknown fields are ignored. `today` is the household's day key.
import { addDays } from "../dates.js";
import { ID_PATTERN } from "../db/firestore.js";
import { isDay } from "./chores.js";
import { collect } from "./households.js";

const STATUSES = ["done", "partial", "skipped", "postponed"];
const DAYS_BACK = 7;
const MAX_POSTPONE_DAYS = 30;
const MAX_MINUTES = 600;
const ROOM_STATUSES = ["done", "skipped"];
const MAX_ROOM_CHORES = 100;

function checkStatus(status) {
  return STATUSES.includes(status)
    ? { value: status }
    : { error: `Must be one of ${STATUSES.join(", ")}` };
}

// Day keys compare as strings.
function checkOn(on, today) {
  if (on === undefined) {
    return { value: today };
  }
  return isDay(on) && on >= addDays(today, -DAYS_BACK) && on <= today
    ? { value: on }
    : {
        error: `Give a day as YYYY-MM-DD, from ${DAYS_BACK} days ago to today`,
      };
}

// Optional: undefined gives { value: undefined }, which collect skips, so the chore's default applies.
function checkMinutes(minutes) {
  if (minutes === undefined) {
    return {};
  }
  return Number.isInteger(minutes) && minutes >= 0 && minutes <= MAX_MINUTES
    ? { value: minutes }
    : { error: `Give an integer from 0 to ${MAX_MINUTES}` };
}

function checkUntil(until, today) {
  if (until === undefined) {
    return { value: addDays(today, 1) };
  }
  return isDay(until) &&
    until > today &&
    until <= addDays(today, MAX_POSTPONE_DAYS)
    ? { value: until }
    : {
        error: `Give a day as YYYY-MM-DD, from tomorrow to ${MAX_POSTPONE_DAYS} days ahead`,
      };
}

// `minutes` counts only for done and partial, `until` only for postponed: for another or an invalid
// status they are neither checked nor returned.
export function parseCompletionBody(body, { today }) {
  const { status, on, minutes, until } = body ?? {};
  return collect({
    status: checkStatus(status),
    on: checkOn(on, today),
    minutes:
      status === "done" || status === "partial" ? checkMinutes(minutes) : {},
    until: status === "postponed" ? checkUntil(until, today) : {},
  });
}

// One message for any failure: the list is small and the client sends it as a whole.
function checkRoomChores(chores) {
  const error = `Give 1 to ${MAX_ROOM_CHORES} chores, each { id, status: done | skipped }, every ID once`;
  if (
    !Array.isArray(chores) ||
    chores.length < 1 ||
    chores.length > MAX_ROOM_CHORES
  ) {
    return { error };
  }
  const valid = chores.every(
    (entry) =>
      // null and strings fail here, before any destructuring.
      typeof entry === "object" &&
      entry !== null &&
      // doc("a/b") would read another path (SEC-9).
      typeof entry.id === "string" &&
      ID_PATTERN.test(entry.id) &&
      ROOM_STATUSES.includes(entry.status),
  );
  // A duplicate would misalign the transaction's reads and write one completion twice.
  if (!valid || new Set(chores.map(({ id }) => id)).size !== chores.length) {
    return { error };
  }
  return { value: chores.map(({ id, status }) => ({ id, status })) };
}

// The request body for completing a room (API-5, SEC-9): { value: { chores: [{ id, status }], minutes? } }
// or { fields }; unknown fields, in the body and in each entry, are dropped.
export function parseRoomCompletionBody(body) {
  const { chores, minutes } = body ?? {};
  return collect({
    chores: checkRoomChores(chores),
    minutes: checkMinutes(minutes),
  });
}
