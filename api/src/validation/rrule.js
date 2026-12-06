// The repeat rules a custom chore may use (SEC-9): a strict subset of RFC 5545 RRULE, checked by hand
// before the day search in recurrence.js ever sees the text.
const MAX_RULE_LENGTH = 200;
const FREQS = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"];
const PART = /^([A-Z]+)=([A-Z0-9,-]+)$/;
const WEEKDAY = /^(-?[1-5])?(MO|TU|WE|TH|FR|SA|SU)$/;
const NUMBER = /^-?[1-9]\d*$/;
const inRange = (text, min, max) =>
  NUMBER.test(text) && Number(text) >= min && Number(text) <= max;
const signedIn = (text, max) =>
  NUMBER.test(text) && Math.abs(Number(text)) <= max;
const each = (value, check) => value.split(",").every(check);

// One check per allowed part; anything else (DTSTART, COUNT, UNTIL, WKST, time parts…) is refused.
const PARTS = {
  FREQ: (value) => FREQS.includes(value),
  INTERVAL: (value) => inRange(value, 1, 99),
  // An ordinal (1SA, -1FR) means "the nth in the month or year", so only MONTHLY and YEARLY take it.
  BYDAY: (value, freq) =>
    each(value, (day) => {
      const match = WEEKDAY.exec(day);
      return (
        match !== null &&
        (match[1] === undefined || freq === "MONTHLY" || freq === "YEARLY")
      );
    }),
  BYMONTHDAY: (value) => each(value, (day) => signedIn(day, 31)),
  BYMONTH: (value) => each(value, (month) => inRange(month, 1, 12)),
  BYSETPOS: (value) => each(value, (pos) => signedIn(pos, 366)),
};

// name → value, or null on a bad shape, an unknown name or a repeated name. The pattern refuses
// lowercase, spaces, the "RRULE:" prefix and empty parts or values.
function splitParts(rule) {
  const parts = new Map();
  for (const part of rule.split(";")) {
    const match = PART.exec(part);
    // Object.hasOwn: a plain lookup would accept inherited names such as "constructor".
    if (match === null || !Object.hasOwn(PARTS, match[1])) {
      return null;
    }
    if (parts.has(match[1])) {
      return null;
    }
    parts.set(match[1], match[2]);
  }
  return parts;
}

const numbers = (value) =>
  value === undefined ? [] : value.split(",").map(Number);

// The typed parts the day search needs; INTERVAL is checked but left out, because only the next-day
// search uses it, from the stored text.
function toParts(parts) {
  const byDay = (parts.get("BYDAY")?.split(",") ?? []).map((day) => {
    const [, n, weekday] = WEEKDAY.exec(day);
    return { n: n === undefined ? 0 : Number(n), weekday };
  });
  return {
    freq: parts.get("FREQ"),
    byDay,
    byMonthDay: numbers(parts.get("BYMONTHDAY")),
    byMonth: numbers(parts.get("BYMONTH")),
    bySetPos: numbers(parts.get("BYSETPOS")),
  };
}

// { freq, byDay: [{ n, weekday }], byMonthDay, byMonth, bySetPos } (n 0: no ordinal), or null when
// the rule is not allowed.
export function parseRule(rule) {
  if (typeof rule !== "string" || rule.length > MAX_RULE_LENGTH) {
    return null;
  }
  const parts = splitParts(rule);
  if (parts === null || !parts.has("FREQ")) {
    return null;
  }
  const freq = parts.get("FREQ");
  for (const [name, value] of parts) {
    if (!PARTS[name](value, freq)) {
      return null;
    }
  }
  // Alone, BYSETPOS would pick from a period's every day, which no household chore needs.
  const hasSet = ["BYDAY", "BYMONTHDAY", "BYMONTH"].some((name) =>
    parts.has(name),
  );
  if (parts.has("BYSETPOS") && !hasSet) {
    return null;
  }
  return toParts(parts);
}
