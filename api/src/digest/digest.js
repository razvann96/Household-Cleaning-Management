import { dayKey } from "../dates.js";

const DEFAULT_DIGEST_TIME = "08:00"; // as the Settings form shows when unset (memberPreferences.js)
const MAX_TITLES = 5;
const RO_PLURAL = new Intl.PluralRules("ro");
const RO_CHORES = { one: "treabă", few: "treburi", other: "de treburi" };

// Its own cache, not the one in dates.js, whose key is only the locale and the zone.
const timeFormatters = new Map();

// The wall-clock time of an instant in a time zone, as "HH:MM" (00:00 to 23:59).
export function localTime(at, timeZone) {
  if (!timeFormatters.has(timeZone)) {
    timeFormatters.set(
      timeZone,
      new Intl.DateTimeFormat("en-GB", {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }),
    );
  }
  return timeFormatters.get(timeZone).format(at);
}

// TODO(TD-daily-digest-1): quiet hours (version 1 R5, R7) come with digest-quiet-hours.
export function isDigestDue({ at, timezone, digestTime, lastDigestDay }) {
  const day = dayKey(at, timezone);
  const due =
    lastDigestDay !== day &&
    localTime(at, timezone) >= (digestTime ?? DEFAULT_DIGEST_TIME); // "HH:MM" compares as text
  return { due, day };
}

function digestTitle(count, minutes, locale) {
  if (locale === "en") {
    return `${count} ${count === 1 ? "chore" : "chores"} today · ${minutes} min`;
  }
  return `${count} ${RO_CHORES[RO_PLURAL.select(count)]} azi · ${minutes} min`;
}

// The push payload of a day's plan, or null when there is nothing to do. A locale other than en
// gets Romanian, the default language. Titles are at most 80 characters, so five of them keep the
// payload far below the ~4 KB push limit.
export function digestMessage(chores, locale) {
  if (chores.length === 0) {
    return null;
  }
  const minutes = chores.reduce((sum, chore) => sum + (chore.minutes ?? 0), 0);
  const titles = chores.slice(0, MAX_TITLES).map(({ title }) => title);
  const rest = chores.length - titles.length;
  return {
    title: digestTitle(chores.length, minutes, locale),
    body: titles.join(", ") + (rest > 0 ? ` +${rest}` : ""),
    url: "/today",
    tag: "daily-digest",
  };
}
