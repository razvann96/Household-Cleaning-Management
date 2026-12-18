import { addDays } from "@/days.js";

// The API's limits on an away period (api/src/validation/users.js, D135) and its return spread (D133).
export const MAX_AWAY_DAYS = 90;
export const MAX_AWAY_AHEAD = 365;
export const SPREAD_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const pad = (n) => String(n).padStart(2, "0");

// The picker's Date is a local midnight (or end of day): local getters read the day the member
// clicked; toISOString would shift it by the zone (D99).
export const toDayKey = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function toDate(day) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

// Days in the period, both ends included.
export const spanDays = (from, to) =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS +
  1;

// First and last of the sorted day keys: the model may hold every day of the range, or a later end
// clicked first, and keeps working if Vuetify changes either. One Date (one click) gives from = to.
function endsOf(dates) {
  const days = dates.map(toDayKey).sort();
  return { from: days[0], to: days.at(-1) };
}

// The API's checks, with its UTC day (D135), so the web refuses exactly what the API refuses (VUE-7).
// An error key under away.settings.errors, or null.
export function checkRange(dates, utcToday) {
  if (!Array.isArray(dates) || dates.length === 0) {
    return "away.settings.errors.incomplete";
  }
  const { from, to } = endsOf(dates);
  if (spanDays(from, to) > MAX_AWAY_DAYS) {
    return "away.settings.errors.tooLong";
  }
  if (to < addDays(utcToday, -1)) {
    return "away.settings.errors.ended";
  }
  if (from > addDays(utcToday, MAX_AWAY_AHEAD)) {
    return "away.settings.errors.tooFar";
  }
  return null;
}

export const rangeBody = (dates) => ({ away: endsOf(dates) });

// "I'm back" (R7): the period ends yesterday, in the household's day, so the return spread still
// applies (D133).
export function backBody(away, day, utcToday) {
  const yesterday = addDays(day, -1);
  // Before the start, or before the API's own limit (D135): nothing left to keep, clear it.
  if (yesterday < away.from || yesterday < addDays(utcToday, -1)) {
    return { away: null };
  }
  return { away: { from: away.from, to: yesterday } };
}

// The API releases the last held chore on to + k (heldBack), so to + k - 1 is the last day with
// chores still held back; with fewer held chores they come sooner, which the web cannot know.
export function inSpread(away, today) {
  const k = Math.min(SPREAD_DAYS, spanDays(away.from, away.to));
  return away.to < today && today < addDays(away.to, k);
}

export function statusOf(away, today) {
  if (!away) {
    return "none";
  }
  if (today < away.from) {
    return "upcoming";
  }
  return away.to < today ? "ended" : "ongoing";
}
