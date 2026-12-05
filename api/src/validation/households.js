// Request bodies for creating and changing a household (API-5, SEC-9). Each parser returns { value }
// or { fields }, one message per invalid field; unknown fields are ignored.

const MAX_NAME_LENGTH = 60;
const LOCALES = ["ro", "en"];
// IANA names only: DateTimeFormat also accepts offsets such as "+01:00", which the pattern refuses.
const ZONE_PATTERN = /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+){0,2}$/;

// The canonical form of an IANA time zone name ("europe/bucharest" → "Europe/Bucharest"), or null.
export function canonicalTimeZone(value) {
  if (
    typeof value !== "string" ||
    value.length > 64 ||
    !ZONE_PATTERN.test(value)
  ) {
    return null;
  }
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions()
      .timeZone;
  } catch {
    return null; // RangeError: unknown zone
  }
}

export function checkName(name) {
  const trimmed = typeof name === "string" ? name.trim() : "";
  return trimmed.length >= 1 && trimmed.length <= MAX_NAME_LENGTH
    ? { value: trimmed }
    : { error: `Give a name of 1 to ${MAX_NAME_LENGTH} characters` };
}

function checkTimeZone(timezone) {
  const value = canonicalTimeZone(timezone);
  return value
    ? { value }
    : { error: "Give an IANA time zone, such as Europe/Bucharest" };
}

// Optional: undefined gives { value: undefined }, which collect skips.
export function checkLocale(locale) {
  return locale === undefined || LOCALES.includes(locale)
    ? { value: locale }
    : { error: `Must be one of ${LOCALES.join(", ")}` };
}

// { value } when no check failed, else { fields } with the message of each failed one.
export function collect(checks) {
  const fields = {};
  const value = {};
  for (const [field, result] of Object.entries(checks)) {
    if (result.error) {
      fields[field] = result.error;
    } else if (result.value !== undefined) {
      value[field] = result.value;
    }
  }
  return Object.keys(fields).length > 0 ? { fields } : { value };
}

export function parseCreateBody(body, templateIds) {
  const { name, timezone, templateId, locale } = body ?? {};
  return collect({
    name: checkName(name),
    timezone: checkTimeZone(timezone),
    templateId: templateIds.includes(templateId)
      ? { value: templateId }
      : { error: `Must be one of ${templateIds.join(", ")}` },
    locale: checkLocale(locale),
  });
}

export function parsePatchBody(body) {
  const { name, timezone } = body ?? {};
  if (name === undefined && timezone === undefined) {
    const error = "Give a name or a time zone";
    return { fields: { name: error, timezone: error } };
  }
  return collect({
    name: name === undefined ? {} : checkName(name),
    timezone: timezone === undefined ? {} : checkTimeZone(timezone),
  });
}
