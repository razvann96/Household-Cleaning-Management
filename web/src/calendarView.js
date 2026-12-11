import { addDays } from "@/days.js";

// Pure helpers for the calendar page (JS-8). Day keys only (YYYY-MM-DD): the weekday and the month
// come from UTC, never from the browser's zone, so a day key cannot shift (D99).
export const VIEWS = ["month", "week", "day"];

// Romanian weeks start on Monday, English ones on Sunday (as en-US in Vuetify's date adapter). The
// page passes the same value to VCalendar, so the grid and the requested range match (R9).
export const FIRST_WEEKDAY = { ro: 1, en: 0 };

export const firstWeekdayOf = (locale) =>
  FIRST_WEEKDAY[locale] ?? FIRST_WEEKDAY.ro;

const weekdayOf = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();

function startOfWeek(day, firstWeekday) {
  return addDays(day, -((weekdayOf(day) - firstWeekday + 7) % 7));
}

// The 1st of the month `step` months after the focus's month.
function firstOfMonth(focus, step = 0) {
  const [year, month] = focus.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + step, 1))
    .toISOString()
    .slice(0, 10);
}

// The days the view shows. The month grid shows whole weeks, from the week of the 1st to the week of
// the last day (at most 42 days), so its range is wider than the month (R1).
export function rangeOf(view, focus, firstWeekday) {
  if (view === "day") {
    return { from: focus, to: focus };
  }
  if (view === "week") {
    const from = startOfWeek(focus, firstWeekday);
    return { from, to: addDays(from, 6) };
  }
  const last = addDays(firstOfMonth(focus, 1), -1);
  return {
    from: startOfWeek(firstOfMonth(focus), firstWeekday),
    to: addDays(startOfWeek(last, firstWeekday), 6),
  };
}

// One day inside the API's window (today - 365 … today + 730, D139) on both sides: before the first
// answer the page uses the browser's day, which can differ from the household's by one (D29, R3).
export const windowOf = (today) => ({
  min: addDays(today, -364),
  max: addDays(today, 729),
});

export const clampRange = ({ from, to }, { min, max }) => ({
  from: from < min ? min : from,
  to: to > max ? max : to,
});

// Prev (step -1) and Next (step 1).
export function stepFocus(view, focus, step) {
  if (view === "day") {
    return addDays(focus, step);
  }
  return view === "week" ? addDays(focus, 7 * step) : firstOfMonth(focus, step);
}

const TITLE_FORMATS = {
  month: { month: "long", year: "numeric" },
  week: { day: "numeric", month: "short", year: "numeric" },
  day: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
};

const dateOf = (day) => new Date(`${day}T00:00:00Z`);

// The period's title in the page's language, formatted in UTC like the day keys.
export function titleOf(view, range, focus, locale) {
  const format = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    ...TITLE_FORMATS[view],
  });
  if (view === "week") {
    return format.formatRange(dateOf(range.from), dateOf(range.to));
  }
  return format.format(dateOf(focus));
}

// "Mine" (R6): my chores and the pool's (no assignee), and what I recorded.
export function mineOnly({ due, done }, uid) {
  return {
    due: due.filter(
      (entry) => entry.assignee === uid || entry.assignee === null,
    ),
    done: done.filter((completion) => completion.by?.uid === uid),
  };
}

// Colours are theme roles only (D173): due primary, overdue error, done success, skipped muted (R4).
const COLORS = {
  due: "primary",
  overdue: "error",
  done: "success",
  partial: "success",
  skipped: "surface-variant",
  postponed: "surface-variant",
};

// All-day VCalendar events (no `timed`), due first, then done.
export function eventsOf({ due, done }) {
  const dueEvents = due.map((entry) => {
    const kind = entry.overdue ? "overdue" : "due";
    return {
      id: `due-${entry.id}-${entry.day}`,
      name: entry.title,
      start: entry.day,
      kind,
      color: COLORS[kind],
      roomId: entry.room.id,
    };
  });
  const doneEvents = done.map((completion) => ({
    id: `done-${completion.id}`,
    name: completion.chore.title,
    start: completion.day,
    kind: completion.status,
    color: COLORS[completion.status] ?? COLORS.skipped,
    roomId: completion.room.id,
  }));
  return [...dueEvents, ...doneEvents];
}
