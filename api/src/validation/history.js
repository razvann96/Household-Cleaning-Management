// The query of the completion history (API-5, SEC-9): { value: { limit, after, filter } } or { fields },
// every error collected; unknown parameters are ignored, as on GET .../chores.
import { ID_PATTERN } from "../db/firestore.js";
import { isDay } from "./chores.js";

const HISTORY_FILTERS = ["roomId", "choreId", "uid"];
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const MAX_CURSOR_LENGTH = 400;

// The cursor is the last record's `doneAt` (ISO string) and ID, so the next page starts after it.
export function encodeCursor({ doneAt, id }) {
  return Buffer.from(`${doneAt}|${id}`).toString("base64url");
}

// `<choreId>--<YYYY-MM-DD>` (D73).
const isCompletionId = (id) =>
  typeof id === "string" &&
  id.slice(-12, -10) === "--" &&
  isDay(id.slice(-10)) &&
  ID_PATTERN.test(id.slice(0, -12));

// The cursor is opaque but untrusted: only a canonical encoding of a real instant and a well-formed
// completion ID passes, so a tampered value answers 400 before any read (SEC-9).
function decodeCursor(text) {
  if (
    typeof text !== "string" ||
    text.length > MAX_CURSOR_LENGTH ||
    !/^[\w-]+$/.test(text)
  ) {
    return null;
  }
  const decoded = Buffer.from(text, "base64url").toString("utf8");
  const [doneAt, id, extra] = decoded.split("|");
  const instant = new Date(doneAt);
  const valid =
    extra === undefined &&
    !Number.isNaN(instant.getTime()) &&
    instant.toISOString() === doneAt &&
    isCompletionId(id) &&
    encodeCursor({ doneAt, id }) === text; // canonical: no padding or stray bits
  return valid ? { doneAt: instant, id } : null;
}

// A repeated parameter arrives as an array and fails the typeof check.
function checkLimit(limit) {
  if (limit === undefined) {
    return DEFAULT_LIMIT;
  }
  const value = Number(limit);
  return typeof limit === "string" &&
    /^\d{1,2}$/.test(limit) &&
    value >= 1 &&
    value <= MAX_LIMIT
    ? value
    : null;
}

export function parseHistoryQuery(query) {
  const fields = {};
  const limit = checkLimit(query.limit);
  if (limit === null) {
    fields.limit = `Give a number from 1 to ${MAX_LIMIT}`;
  }
  const after = query.after === undefined ? null : decodeCursor(query.after);
  if (after === null && query.after !== undefined) {
    fields.after = "Invalid cursor";
  }
  const given = HISTORY_FILTERS.filter((name) => query[name] !== undefined);
  for (const name of given) {
    if (typeof query[name] !== "string" || !ID_PATTERN.test(query[name])) {
      fields[name] = "Give a valid ID";
    }
  }
  if (given.length > 1) {
    fields.filter = `Give at most one of ${HISTORY_FILTERS.join(", ")}`;
  }
  if (Object.keys(fields).length > 0) {
    return { fields };
  }
  const filter =
    given.length === 1 ? { name: given[0], value: query[given[0]] } : null;
  return { value: { limit, after, filter } };
}
