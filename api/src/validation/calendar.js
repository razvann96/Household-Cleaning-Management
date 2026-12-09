// The query of the household calendar (R2, API-5, SEC-9): { value: { from, to } } or { fields },
// every error collected; unknown parameters are ignored, as on GET .../completions.
import { addDays } from "../dates.js";
import { isDay } from "./chores.js";

export const MAX_CALENDAR_DAYS = 42; // a 6-week month grid; bounds the work at 400 chores × 42 days
// The window keeps the day arithmetic in four-digit years: past 9999 a day key sorts below every
// other and the projection would never end; year 0000 is below Firestore's first timestamp.
const DAYS_BACK = 365; // completions of the past year
const DAYS_AHEAD = 730; // as MAX_DAYS_AHEAD in chores.js: no due day is set further

// `today` is the household's day key; day keys compare as strings (DATA-9).
export function parseCalendarQuery({ from, to }, today) {
  const fields = {};
  // isDay rejects a repeated parameter, which Express gives as an array.
  if (!isDay(from)) {
    fields.from = "Give a day as YYYY-MM-DD";
  } else if (from < addDays(today, -DAYS_BACK)) {
    fields.from = `Give a day at most ${DAYS_BACK} days ago`;
  }
  if (!isDay(to)) {
    fields.to = "Give a day as YYYY-MM-DD";
  } else if (to > addDays(today, DAYS_AHEAD)) {
    fields.to = `Give a day at most ${DAYS_AHEAD} days ahead`;
  }
  if (fields.from === undefined && fields.to === undefined) {
    if (to < from) {
      fields.to = "Must not be before from";
    } else if (to > addDays(from, MAX_CALENDAR_DAYS - 1)) {
      fields.to = `Give at most ${MAX_CALENDAR_DAYS} days`;
    }
  }
  return Object.keys(fields).length > 0 ? { fields } : { value: { from, to } };
}
