// The digest schedule form's pure logic: the form from a profile, the API's checks (VUE-7), the PATCH
// body, the mapping of the API's field errors and the quiet-hours hint. Same rules as
// api/src/validation/users.js (checkDigestTime, checkQuietHours) and api/src/digest/digest.js.

const DEFAULT_DIGEST_TIME = "08:00";
const DEFAULT_QUIET = { from: "22:00", to: "07:00" };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const KEYS = "pages.settings.notifications.schedule";

// One translation key per error: a time that is not HH:MM, From equal to To, and the API's quietHours.
export const ERROR = Object.fromEntries(
  ["time", "same", "quietHours"].map((name) => [
    name,
    `${KEYS}.errors.${name}`,
  ]),
);

export const HINT = { later: `${KEYS}.hintLater`, never: `${KEYS}.hintNever` };

const isTime = (value) => typeof value === "string" && TIME.test(value);

// From and To stay in the form while the switch is off, so turning it on again shows them (R3).
export function toScheduleForm(profile) {
  const quietHours = profile?.quietHours;
  return {
    digestTime: profile?.digestTime ?? DEFAULT_DIGEST_TIME,
    quiet: !!quietHours,
    from: quietHours?.from ?? DEFAULT_QUIET.from,
    to: quietHours?.to ?? DEFAULT_QUIET.to,
  };
}

// { digestTime?, from?, to?, quietHours? } of translation keys, empty when the form is valid (R5).
// From and To are checked only while quiet hours are on: switched off, they are not sent.
export function checkSchedule(form) {
  const errors = {};
  if (!isTime(form.digestTime)) {
    errors.digestTime = ERROR.time;
  }
  if (form.quiet) {
    for (const field of ["from", "to"]) {
      if (!isTime(form[field])) {
        errors[field] = ERROR.time;
      }
    }
    if (isTime(form.from) && form.from === form.to) {
      errors.quietHours = ERROR.same;
    }
  }
  return errors;
}

// Off sends null, which clears the saved window (R4).
export function scheduleBody({ digestTime, quiet, from, to }) {
  return { digestTime, quietHours: quiet ? { from, to } : null };
}

// The API's field errors as form errors, or null when no field of the form is named: the caller
// then shows the general message. The API's text is developer text (VUE-5), so a key is shown.
export function scheduleFieldErrors(fields) {
  const errors = {};
  if (fields?.digestTime) {
    errors.digestTime = ERROR.time;
  }
  if (fields?.quietHours) {
    errors.quietHours = ERROR.quietHours;
  }
  return Object.keys(errors).length > 0 ? errors : null;
}

// What quiet hours do to the digest, as the API's isDigestDue applies them: null outside them,
// "later" (sent when they end, at `to`) or "never" (the evening part of a window past midnight:
// held back until midnight, then a new day starts; KI-digest-quiet-hours-1). Not blocking (R7).
// From is inclusive and To exclusive, as in inQuietHours; HH:MM strings compare in time order.
export function digestHint({ digestTime, quiet, from, to }) {
  if (!quiet || ![digestTime, from, to].every(isTime) || from === to) {
    return null;
  }
  const inside =
    from < to
      ? digestTime >= from && digestTime < to
      : digestTime >= from || digestTime < to;
  if (!inside) {
    return null;
  }
  return from > to && digestTime >= from
    ? { key: HINT.never }
    : { key: HINT.later, time: to };
}
