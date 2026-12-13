// Filters of the All chores page; they live in the URL query next to `sort` (room, assignee, due).

// `none` is a chore that is not scheduled (`due: null`).
export const DUE_STATES = ["overdue", "today", "upcoming", "none"];
// The shared pool: chores without an assignee. Firebase uids are 28 characters, so no uid is "pool".
export const POOL = "pool";

const KEYS = ["room", "assignee", "due"];

// `?room=a&room=b` gives an array: only the first value counts, as in parseSort.
const first = (value) => (Array.isArray(value) ? value[0] : value);
const text = (value) => {
  const candidate = first(value);
  return typeof candidate === "string" && candidate !== "" ? candidate : null;
};

// Unknown due states are dropped; any room or assignee ID is kept, since only the page knows
// which ones are stale, and a stale one must still filter to an empty list (R6).
export function parseFilters(query) {
  const wanted = String(text(query.due) ?? "").split(",");
  return {
    room: text(query.room),
    assignee: text(query.assignee),
    due: DUE_STATES.filter((state) => wanted.includes(state)), // canonical order, no repeats
  };
}

// The query with the filter keys replaced; other keys (sort) are kept and empty filters left out,
// since a null value would leave a bare `?room` key (R5, R7).
export function withFilters(query, { room, assignee, due }) {
  const next = Object.fromEntries(
    Object.entries(query).filter(([key]) => !KEYS.includes(key)),
  );
  if (room) {
    next.room = room;
  }
  if (assignee) {
    next.assignee = assignee;
  }
  if (due.length > 0) {
    next.due = DUE_STATES.filter((state) => due.includes(state)).join(",");
  }
  return next;
}

// AND across the filters, OR inside `due` (R3, R4); returns a new array.
export function filterChores(chores, { room, assignee, due }) {
  return chores.filter(
    (chore) =>
      (!room || chore.room?.id === room) &&
      (!assignee ||
        (assignee === POOL ? !chore.assignee : chore.assignee === assignee)) &&
      (due.length === 0 || due.includes(chore.due ?? "none")),
  );
}

// One option per room that has chores, by name in the UI language (R1); orphan chores have none.
export function roomOptions(chores, locale) {
  const names = new Map();
  for (const chore of chores) {
    if (chore.room?.id && !names.has(chore.room.id)) {
      names.set(chore.room.id, chore.room.name);
    }
  }
  const collator = new Intl.Collator(locale);
  return [...names]
    .map(([value, title]) => ({ value, title }))
    .sort((a, b) => collator.compare(a.title ?? "", b.title ?? ""));
}
