// rrule is a CommonJS bundle without an exports map: Node guarantees only the default import.
import rrule from "rrule";
import { addDays, dayKey, startOfDay } from "./dates.js";

const { RRule } = rrule;

// The local midnight of the next due day after `after`, in the household's time zone (DATA-9);
// null when a fixed rule has no more occurrences, and always for a one-off chore.
export function nextDueAt(recurrence, after, timeZone) {
  const day = dayKey(after, timeZone);
  if (recurrence.type === "elastic") {
    return startOfDay(addDays(day, recurrence.everyDays), timeZone);
  }
  if (recurrence.type === "fixed") {
    const next = nextOccurrenceDay(recurrence.rule, day);
    return next === null ? null : startOfDay(next, timeZone);
  }
  if (recurrence.type === "once") {
    return null;
  }
  throw new Error(`Unknown recurrence type: ${recurrence.type}`);
}

// No tzid: rrule's results with one depend on the machine's time zone. The rule runs on floating days
// instead, where a UTC-midnight date stands for a local calendar day.
function nextOccurrenceDay(rule, day) {
  const dtstart = new Date(`${day}T00:00:00Z`);
  const next = new RRule({ ...RRule.parseString(rule), dtstart }).after(
    dtstart,
  ); // strictly after the day
  return next?.toISOString().slice(0, 10) ?? null;
}
