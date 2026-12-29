// Request bodies for creating and changing a household (API-5, SEC-9). Each parser returns { value }
// or { fields }, one message per invalid field; unknown fields are ignored.

const MAX_NAME_LENGTH = 60;
const LOCALES = ["ro", "en"];
// The longest Firebase Auth uid.
const MAX_UID_LENGTH = 128;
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

const MAX_EXCLUDED = 200;
const MAX_ID_LENGTH = 100;
const EXCLUDE_KEYS = ["rooms", "appliances", "chores"];

const shown = (value) => String(value).slice(0, MAX_ID_LENGTH);
const isId = (value) =>
  typeof value === "string" && value.length <= MAX_ID_LENGTH;

// Optional: what the household leaves out of its template. `index` is { rooms, appliances, chores },
// the template's own IDs (templateIds in catalog/build.js), so nothing outside the catalog gets through.
function checkExclude(exclude, index) {
  if (exclude === undefined) {
    return { value: undefined };
  }
  if (
    typeof exclude !== "object" ||
    exclude === null ||
    Array.isArray(exclude)
  ) {
    return { error: "Must be an object with rooms, appliances and chores" };
  }
  let total = 0;
  for (const key of EXCLUDE_KEYS) {
    if (exclude[key] === undefined) {
      continue;
    }
    if (!Array.isArray(exclude[key])) {
      return { error: `${key} must be an array` };
    }
    total += exclude[key].length;
  }
  if (total > MAX_EXCLUDED) {
    return { error: `Leave out at most ${MAX_EXCLUDED} items` };
  }
  const { rooms = [], appliances = [], chores = [] } = exclude;
  const room = rooms.find((id) => !isId(id) || !index.rooms.has(id));
  if (room !== undefined) {
    return { error: `Unknown room "${shown(room)}"` };
  }
  const chore = chores.find((id) => !isId(id) || !index.chores.has(id));
  if (chore !== undefined) {
    return { error: `Unknown chore "${shown(chore)}"` };
  }
  const appliance = appliances.find(
    (a) =>
      typeof a !== "object" ||
      a === null ||
      !isId(a.roomId) ||
      !isId(a.type) ||
      !index.appliances.has(`${a.roomId}/${a.type}`),
  );
  if (appliance !== undefined) {
    return { error: "Unknown appliance" };
  }
  if ([...index.rooms].every((id) => rooms.includes(id))) {
    return { error: "Keep at least one room" };
  }
  return { value: { rooms, appliances, chores } };
}

// `indexOf(templateId)` gives the template's ID index; it is called only for a valid templateId.
export function parseCreateBody(body, templateIds, indexOf) {
  const { name, timezone, templateId, locale, exclude } = body ?? {};
  const validTemplate = templateIds.includes(templateId);
  return collect({
    name: checkName(name),
    timezone: checkTimeZone(timezone),
    templateId: validTemplate
      ? { value: templateId }
      : { error: `Must be one of ${templateIds.join(", ")}` },
    locale: checkLocale(locale),
    exclude: validTemplate
      ? checkExclude(exclude, indexOf(templateId))
      : { value: undefined },
  });
}

// The type only: membership is checked by the store, on the transaction's snapshot.
function checkOwnerId(ownerId) {
  return typeof ownerId === "string" &&
    ownerId.length >= 1 &&
    ownerId.length <= MAX_UID_LENGTH
    ? { value: ownerId }
    : { error: "Must be a member of this household" };
}

export function parsePatchBody(body) {
  const { name, timezone, ownerId } = body ?? {};
  if (name === undefined && timezone === undefined && ownerId === undefined) {
    const error = "Give a name, a time zone or an owner";
    return { fields: { name: error, timezone: error, ownerId: error } };
  }
  return collect({
    name: name === undefined ? {} : checkName(name),
    timezone: timezone === undefined ? {} : checkTimeZone(timezone),
    ownerId: ownerId === undefined ? {} : checkOwnerId(ownerId),
  });
}
