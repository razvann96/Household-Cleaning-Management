// The calendar day of an instant in a time zone, as YYYY-MM-DD ("en-CA" formats year-month-day),
// so two keys compare correctly with <, === and > (DATA-9).
export function dayKey(date, timeZone) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

// "overdue" | "today" | "upcoming"; null for a chore that was never scheduled.
export function dueState(nextDueAt, now, timeZone) {
  if (nextDueAt === null) {
    return null;
  }
  const due = dayKey(nextDueAt, timeZone);
  const today = dayKey(now, timeZone);
  if (due < today) {
    return "overdue";
  }
  return due === today ? "today" : "upcoming";
}
