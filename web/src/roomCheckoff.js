// Pure helpers of the room check-off dialog on Today.

// The API's limit for a room's total minutes (MAX_MINUTES in api/src/validation/completions.js).
export const MAX_MINUTES = 600;

const DUE = ["overdue", "today"];

// The rooms that have chores, named from the chores' room copies (DATA-8).
export function roomsOf(chores) {
  const rooms = new Map();
  for (const { room } of chores) {
    if (room && !rooms.has(room.id)) {
      rooms.set(room.id, { id: room.id, name: room.name });
    }
  }
  return [...rooms.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// Due chores start ticked as Done (R4); an absent key means unticked.
export function defaultTicks(chores) {
  return Object.fromEntries(
    chores.filter(({ due }) => DUE.includes(due)).map(({ id }) => [id, "done"]),
  );
}

// The same rule as the API (VUE-7): a whole number from 0 to MAX_MINUTES, or nothing.
export function parseMinutes(text) {
  const trimmed = text.trim();
  if (trimmed === "") {
    return {};
  }
  if (!/^\d+$/.test(trimmed) || Number(trimmed) > MAX_MINUTES) {
    return { error: true };
  }
  return { value: Number(trimmed) };
}

// The API splits the minutes over the Done chores only, so without one they are not sent.
export function roomBody(ticks, minutes) {
  const chores = Object.entries(ticks).map(([id, status]) => ({ id, status }));
  const anyDone = chores.some(({ status }) => status === "done");
  return minutes !== undefined && anyDone ? { chores, minutes } : { chores };
}

// `answer.skipped` lists the chores already recorded today, not the Skip status (D79).
export function roomNotice(room, { completions, skipped }) {
  const count = (status) =>
    completions.filter((completion) => completion.status === status).length;
  const params = {
    room: room.name,
    done: count("done"),
    skipped: count("skipped"),
    already: skipped.length,
  };
  const key =
    params.already > 0 ? "today.room.noticeAlready" : "today.room.notice";
  return { key, params };
}
