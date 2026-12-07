// The chore dialog's pure logic: the form from a chore, the API's checks (VUE-7), the POST body,
// the PATCH diff and the mapping of the API's field errors. Same limits as api/src/validation/chores.js.
const MAX_TITLE_LENGTH = 80;
const MAX_EVERY_DAYS = 365;
const MAX_MINUTES = 240;

// One translation key per form field.
export const ERROR = {
  title: "rooms.chore.form.error.title",
  everyDays: "rooms.chore.form.error.everyDays",
  minutes: "rooms.chore.form.error.minutes",
  assignee: "rooms.chore.form.error.assignee",
};

// Numbers are kept as text: a type="number" field gives strings, and "" or "0" must reach the check (R2).
export function toForm(chore) {
  if (!chore) {
    return {
      title: "",
      repeat: "elastic",
      everyDays: "7",
      minutes: "15",
      assignee: null,
    };
  }
  return {
    title: chore.title,
    repeat: chore.recurrence?.type ?? "elastic",
    everyDays: String(chore.recurrence?.everyDays ?? 7),
    minutes: String(chore.minutes),
    assignee: chore.assignee ?? null,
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

// { field: translationKey }, empty when the form is valid.
export function checkForm(form, members) {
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
  return errors;
}

function recurrenceOf(form) {
  return form.repeat === "once"
    ? { type: "once" }
    : { type: "elastic", everyDays: Number(form.everyDays) };
}

// Exactly the five fields of R3; the title trimmed, as the API stores it; null is the shared pool.
export function newChoreBody(roomId, form) {
  return {
    title: form.title.trim(),
    roomId,
    recurrence: recurrenceOf(form),
    minutes: Number(form.minutes),
    assignee: form.assignee,
  };
}

// Only what differs from the stored chore (R5); a fixed rule is never sent (R6).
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
  return changes;
}

// The API's field errors as form errors. The API's text is developer text (VUE-5), so the
// translated key is shown; recurrence maps to the days field only when that field is shown.
// Empty when no field of the form is named: the caller then shows the general message.
export function apiFieldErrors(fields, form) {
  const errors = {};
  for (const field of ["title", "minutes", "assignee"]) {
    if (fields[field]) {
      errors[field] = ERROR[field];
    }
  }
  if (fields.recurrence && form.repeat === "elastic") {
    errors.everyDays = ERROR.everyDays;
  }
  return errors;
}
