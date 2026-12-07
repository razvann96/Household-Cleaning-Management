// The chore dialog's pure logic: the form from a chore, the API's checks (VUE-7), the POST body,
// the PATCH diff and the mapping of the API's field errors. Same limits as api/src/validation/chores.js.
import { addDays, isDay } from "@/days.js";

const MAX_TITLE_LENGTH = 80;
const MAX_EVERY_DAYS = 365;
const MAX_MINUTES = 240;
export const LEVELS = [1, 2, 3]; // effort and importance
export const NOTIFY = ["never", "digest", "push"];
export const MAX_DAYS_AHEAD = 730;
// The fields of the "More options" section: an error on one of them opens it.
export const MORE_FIELDS = [
  "effort",
  "importance",
  "notify",
  "applianceType",
  "dueOn",
];

// One translation key per form field.
export const ERROR = Object.fromEntries(
  ["title", "everyDays", "minutes", "assignee", ...MORE_FIELDS].map((field) => [
    field,
    `rooms.chore.form.error.${field}`,
  ]),
);

// Numbers typed in a field are kept as text: a type="number" field gives strings, and "" or "0" must
// reach the check (R2). Effort and importance are toggle values, so numbers. The due day starts empty,
// also on edit: empty keeps the schedule, so an overdue chore never blocks a save.
export function toForm(chore) {
  if (!chore) {
    return {
      title: "",
      repeat: "elastic",
      everyDays: "7",
      minutes: "15",
      assignee: null,
      effort: 2,
      importance: 2,
      notify: "digest",
      applianceType: null,
      dueOn: "",
    };
  }
  return {
    title: chore.title,
    repeat: chore.recurrence?.type ?? "elastic",
    everyDays: String(chore.recurrence?.everyDays ?? 7),
    minutes: String(chore.minutes),
    assignee: chore.assignee ?? null,
    effort: chore.effort ?? 2,
    importance: chore.importance ?? 2,
    notify: chore.notify ?? "digest",
    applianceType: chore.appliance?.type ?? null,
    dueOn: "",
  };
}

// Whether the text is an integer from min to max; Number("") is 0, so empty text is refused first.
function inRange(text, min, max) {
  if (String(text).trim() === "") {
    return false;
  }
  const value = Number(text);
  return Number.isInteger(value) && value >= min && value <= max;
}

// A picked due day from today to MAX_DAYS_AHEAD; day keys compare as strings (DATA-9).
function inDueRange(day, today) {
  return isDay(day) && day >= today && day <= addDays(today, MAX_DAYS_AHEAD);
}

// { field: translationKey }, empty when the form is valid. The room's appliance types and the
// household's today come from the dialog; without today the due day is not checked.
export function checkForm(form, members, { applianceTypes = [], today } = {}) {
  const errors = {};
  const title = form.title.trim();
  if (title.length < 1 || title.length > MAX_TITLE_LENGTH) {
    errors.title = ERROR.title;
  }
  // Only a shown field is checked: a hidden one would hold an error nobody sees.
  if (
    form.repeat === "elastic" &&
    !inRange(form.everyDays, 1, MAX_EVERY_DAYS)
  ) {
    errors.everyDays = ERROR.everyDays;
  }
  if (!inRange(form.minutes, 1, MAX_MINUTES)) {
    errors.minutes = ERROR.minutes;
  }
  if (form.assignee !== null && !Object.hasOwn(members, form.assignee)) {
    errors.assignee = ERROR.assignee;
  }
  if (!LEVELS.includes(form.effort)) {
    errors.effort = ERROR.effort;
  }
  if (!LEVELS.includes(form.importance)) {
    errors.importance = ERROR.importance;
  }
  if (!NOTIFY.includes(form.notify)) {
    errors.notify = ERROR.notify;
  }
  if (
    form.applianceType !== null &&
    !applianceTypes.includes(form.applianceType)
  ) {
    errors.applianceType = ERROR.applianceType;
  }
  // "" and null (the field's clear button) mean no choice.
  if (today && form.dueOn && !inDueRange(form.dueOn, today)) {
    errors.dueOn = ERROR.dueOn;
  }
  return errors;
}

function recurrenceOf(form) {
  return form.repeat === "once"
    ? { type: "once" }
    : { type: "elastic", everyDays: Number(form.everyDays) };
}

// Exactly the nine fields of R7, plus dueOn only when a day is picked; the title trimmed, as the
// API stores it; null is the shared pool, and no appliance.
export function newChoreBody(roomId, form) {
  return {
    title: form.title.trim(),
    roomId,
    recurrence: recurrenceOf(form),
    minutes: Number(form.minutes),
    assignee: form.assignee,
    effort: form.effort,
    importance: form.importance,
    notify: form.notify,
    applianceType: form.applianceType,
    ...(form.dueOn ? { dueOn: form.dueOn } : {}),
  };
}

// Only what differs from the stored chore (R5, R8); a fixed rule is never sent (R6).
export function choreChanges(chore, form) {
  const changes = {};
  const title = form.title.trim();
  if (title !== chore.title) {
    changes.title = title;
  }
  const old = chore.recurrence;
  if (old?.type !== "fixed") {
    const next = recurrenceOf(form);
    if (next.type !== old?.type || next.everyDays !== old?.everyDays) {
      changes.recurrence = next;
    }
  }
  const minutes = Number(form.minutes);
  if (minutes !== chore.minutes) {
    changes.minutes = minutes;
  }
  if (form.assignee !== (chore.assignee ?? null)) {
    changes.assignee = form.assignee;
  }
  // Against the stored values with their defaults, so a chore without the fields gives no change.
  const stored = toForm(chore);
  for (const field of ["effort", "importance", "notify", "applianceType"]) {
    if (form[field] !== stored[field]) {
      changes[field] = form[field]; // applianceType null removes the link (R8)
    }
  }
  // A picked day always reschedules (D71), also a fixed chore and a done one-off.
  if (form.dueOn) {
    changes.dueOn = form.dueOn;
  }
  return changes;
}

// The API's field errors as form errors. The API's text is developer text (VUE-5), so the
// translated key is shown; recurrence maps to the days field only when that field is shown.
// Empty when no field of the form is named: the caller then shows the general message.
export function apiFieldErrors(fields, form) {
  const errors = {};
  for (const field of ["title", "minutes", "assignee", ...MORE_FIELDS]) {
    if (fields[field]) {
      errors[field] = ERROR[field];
    }
  }
  if (fields.recurrence && form.repeat === "elastic") {
    errors.everyDays = ERROR.everyDays;
  }
  return errors;
}
