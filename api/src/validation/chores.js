// Request bodies for creating and changing a chore (API-5, SEC-9): { value } (on create, with every
// default applied) or { fields }, one message per invalid field; unknown fields are ignored.
import { addDays } from "../dates.js";
import { ID_PATTERN } from "../db/firestore.js";
import { firstRuleDay } from "../recurrence.js";
import { collect } from "./households.js";
import { parseRule } from "./rrule.js";

const MAX_TITLE_LENGTH = 80;
const NOTIFY = ["never", "digest", "push"];
const MAX_DAYS_AHEAD = 730;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function checkTitle(title) {
  const trimmed = typeof title === "string" ? title.trim() : "";
  return trimmed.length >= 1 && trimmed.length <= MAX_TITLE_LENGTH
    ? { value: trimmed }
    : { error: `Give a title of 1 to ${MAX_TITLE_LENGTH} characters` };
}

function checkRoomId(roomId) {
  // Body IDs pass no router.param, so the allow-list is applied here (SEC-9).
  return typeof roomId === "string" && ID_PATTERN.test(roomId)
    ? { value: roomId }
    : { error: "Give the ID of a room of this household" };
}

const RULE_ERROR =
  "Give a repeat rule: FREQ=DAILY, WEEKLY, MONTHLY or YEARLY, with INTERVAL, BYDAY, BYMONTHDAY, BYMONTH or BYSETPOS";

// Shape first (SEC-9): only an allowed rule is searched. `since` is the first rule day from `start`;
// a client `since` is never read. Exported for a stored rule moved to a new dueOn (PATCH).
export function checkFixedRule(rule, start, today) {
  const parts = parseRule(rule);
  if (parts === null) {
    return { error: RULE_ERROR };
  }
  const since = firstRuleDay(parts, start, addDays(today, MAX_DAYS_AHEAD));
  return since === null
    ? { error: `The rule has no day in the next ${MAX_DAYS_AHEAD} days` }
    : { value: { type: "fixed", rule, since } };
}

// `start` is the chore's first possible day: a valid dueOn, else today.
function checkRecurrence(recurrence, { start, today }) {
  const { type, everyDays, rule } = recurrence ?? {};
  if (type === "elastic") {
    return Number.isInteger(everyDays) && everyDays >= 1 && everyDays <= 365
      ? { value: { type, everyDays } }
      : { error: "Give everyDays, an integer from 1 to 365" };
  }
  if (type === "once") {
    return { value: { type } };
  }
  if (type === "fixed") {
    return checkFixedRule(rule, start, today);
  }
  return { error: "Must be an elastic, fixed or one-off recurrence" };
}

// undefined takes the fallback; Number.isInteger refuses strings and fractions.
function checkInteger(value, min, max, fallback) {
  if (value === undefined) {
    return { value: fallback };
  }
  return Number.isInteger(value) && value >= min && value <= max
    ? { value }
    : { error: `Give an integer from ${min} to ${max}` };
}

// undefined takes the fallback; a null in `choices` accepts an explicit null.
function checkChoice(value, choices, fallback) {
  if (value === undefined) {
    return { value: fallback };
  }
  return choices.includes(value)
    ? { value }
    : { error: `Must be one of ${choices.map(String).join(", ")}` };
}

// Object.hasOwn: a plain lookup would accept inherited keys such as "constructor".
function checkAssignee(assignee, members) {
  if (assignee === undefined || assignee === null) {
    return { value: null };
  }
  return typeof assignee === "string" && Object.hasOwn(members, assignee)
    ? { value: assignee }
    : { error: "Must be null or a member of this household" };
}

// Whether the text is a real calendar day as YYYY-MM-DD. NaN for an impossible month (2026-13-01),
// where addDays would throw a RangeError; 2026-02-30 parses as 2 March, so it fails the round trip.
export function isDay(text) {
  return (
    typeof text === "string" &&
    DAY_PATTERN.test(text) &&
    !Number.isNaN(Date.parse(`${text}T00:00:00Z`)) &&
    addDays(text, 0) === text
  );
}

// A real calendar day from `today` to 2 years ahead; both are day keys, which compare as strings.
function checkDueOn(dueOn, today) {
  if (dueOn === undefined) {
    return {};
  }
  const error = `Give a day as YYYY-MM-DD, from today to ${MAX_DAYS_AHEAD} days ahead`;
  if (!isDay(dueOn)) {
    return { error };
  }
  return dueOn >= today && dueOn <= addDays(today, MAX_DAYS_AHEAD)
    ? { value: dueOn }
    : { error };
}

const PATCHABLE = [
  "title",
  "action",
  "recurrence",
  "minutes",
  "effort",
  "importance",
  "notify",
  "assignee",
  "dueOn",
  "roomId",
  "applianceType",
];

// `members` is the household's member map, already read by requireMember; `today` its day key.
export function parseCreateChoreBody(body, context) {
  return collect(choreChecks(body ?? {}, context));
}

// Only the fields present are checked: an absent field must never take a POST default. An explicit
// null is checked too, and is valid only for action, assignee and applianceType.
export function parsePatchChoreBody(body, context) {
  const input = body ?? {};
  const given = PATCHABLE.filter((field) => input[field] !== undefined);
  if (given.length === 0) {
    return { fields: { body: "Give at least one field to change" } };
  }
  const checks = choreChecks(input, context);
  return collect(
    Object.fromEntries(given.map((field) => [field, checks[field]])),
  );
}

// The result of every field check, defaults applied, keyed by field.
function choreChecks(input, { actions, applianceTypes, members, today }) {
  // An invalid dueOn reports its own error; the rule is then checked from today.
  const dueOn = checkDueOn(input.dueOn, today);
  return {
    title: checkTitle(input.title),
    roomId: checkRoomId(input.roomId),
    recurrence: checkRecurrence(input.recurrence, {
      start: dueOn.value ?? today,
      today,
    }),
    applianceType: checkChoice(
      input.applianceType,
      [null, ...applianceTypes],
      null,
    ),
    action: checkChoice(input.action, [null, ...actions], null),
    minutes: checkInteger(input.minutes, 1, 240, 15),
    effort: checkInteger(input.effort, 1, 3, 2),
    importance: checkInteger(input.importance, 1, 3, 2),
    notify: checkChoice(input.notify, NOTIFY, "digest"),
    assignee: checkAssignee(input.assignee, members),
    dueOn,
  };
}
