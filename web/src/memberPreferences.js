// The member preferences form's pure logic: the form from a profile, the API's checks (VUE-7), the PATCH
// body and the mapping of the API's field errors. Same limits as api/src/validation/users.js.

// Display order, Monday first; the API's keys are the same, in sun…sat order.
export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const API_DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DEFAULT_MINUTES = 30;
const MAX_MINUTES = 600;
const DEFAULT_DIGEST_TIME = "08:00";
const DIGEST_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// One translation key per error: a day's minutes, the digest time, and the whole budget from the API.
export const ERROR = Object.fromEntries(
  ["minutes", "digestTime", "timeBudget"].map((field) => [
    field,
    `pages.settings.preferences.errors.${field}`,
  ]),
);

// Minutes are kept as text, as a type="number" field gives strings and "" must reach the check.
// An unset budget gives every day DEFAULT_MINUTES, an unset digest time DEFAULT_DIGEST_TIME (R4, R6).
export function toForm(profile) {
  const budget = profile?.timeBudget;
  const days = Object.fromEntries(
    DAYS.map((day) => {
      const minutes = budget ? budget[day] : DEFAULT_MINUTES;
      return [day, { available: minutes > 0, minutes: String(minutes) }];
    }),
  );
  return { days, digestTime: profile?.digestTime ?? DEFAULT_DIGEST_TIME };
}

// A new day: off means 0 minutes; on gives DEFAULT_MINUTES back to a day that had none.
export function setAvailable(day, on) {
  if (!on) {
    return { available: false, minutes: "0" };
  }
  return {
    available: true,
    minutes: Number(day.minutes) > 0 ? day.minutes : String(DEFAULT_MINUTES),
  };
}

// Whether the text is an integer from 0 to MAX_MINUTES; Number("") is 0, so empty text is refused first.
function validMinutes(text) {
  if (String(text).trim() === "") {
    return false;
  }
  const value = Number(text);
  return Number.isInteger(value) && value >= 0 && value <= MAX_MINUTES;
}

// { day or "digestTime": translationKey }, empty when the form is valid. A day that is off sends 0, so
// only an available day is checked.
export function checkForm(form) {
  const errors = {};
  for (const day of DAYS) {
    const { available, minutes } = form.days[day];
    if (available && !validMinutes(minutes)) {
      errors[day] = ERROR.minutes;
    }
  }
  if (
    typeof form.digestTime !== "string" ||
    !DIGEST_TIME.test(form.digestTime)
  ) {
    errors.digestTime = ERROR.digestTime;
  }
  return errors;
}

// All seven API keys as numbers, 0 for a day that is off (R5, R7).
export function toBody(form) {
  const timeBudget = Object.fromEntries(
    API_DAYS.map((day) => {
      const { available, minutes } = form.days[day];
      return [day, available ? Number(minutes) : 0];
    }),
  );
  return { timeBudget, digestTime: form.digestTime };
}

// The API's field errors as form errors, or null when no field of the form is named: the caller
// then shows the general message. The API's text is developer text (VUE-5), so a key is shown.
export function apiFieldErrors(fields) {
  const errors = {};
  if (fields?.timeBudget) {
    errors.timeBudget = ERROR.timeBudget;
  }
  if (fields?.digestTime) {
    errors.digestTime = ERROR.digestTime;
  }
  return Object.keys(errors).length > 0 ? errors : null;
}
