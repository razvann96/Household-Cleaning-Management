import { addDays, dayKey, startOfDay } from "../dates.js";
import { nextDueAt } from "../recurrence.js";

const HISTORY_DAYS = 60;
// The first three elastic chores of a household due this often or less often show each due state (R9).
const FORCED_OFFSETS = [-2, 0, 3]; // overdue, today, upcoming
const FORCED_MIN_EVERY_DAYS = 7;
const PAST_STATUSES = [
  { weight: 70, value: "done" },
  { weight: 10, value: "partial" },
  { weight: 10, value: "skipped" },
  { weight: 10, value: "postponed" },
];
const LATEST_STATUSES = [
  { weight: 80, value: "done" },
  { weight: 20, value: "partial" },
];

// Completions of the last 60 days and the chores with lastDoneAt and nextDueAt. Pure: every random
// value comes from the seeded faker and every date from `now` (JS-8).
export function buildHistory({ chores, members, now, timeZone, faker }) {
  const today = dayKey(now, timeZone);
  const forced = [...FORCED_OFFSETS];
  const completions = [];
  const dated = chores.map((chore) => {
    const { days, next } =
      chore.recurrence.type === "elastic"
        ? elasticDays(
            chore.recurrence.everyDays,
            dueOffset(chore, forced, faker),
            today,
            faker,
          )
        : fixedDays(chore.recurrence, today, timeZone);
    const records = days.map((day, index) =>
      completion(chore, day, index === 0 ? LATEST_STATUSES : PAST_STATUSES, {
        members,
        timeZone,
        faker,
      }),
    );
    completions.push(...records);
    const latest = records.find(
      ({ status }) => status === "done" || status === "partial",
    );
    return {
      ...chore,
      lastDoneAt: latest?.doneAt ?? null,
      nextDueAt: next === null ? null : startOfDay(next, timeZone),
    };
  });
  return { chores: dated, completions };
}

// The next due day as an offset from today: forced for the first eligible chores, random otherwise.
function dueOffset(chore, forced, faker) {
  const { everyDays } = chore.recurrence;
  if (everyDays >= FORCED_MIN_EVERY_DAYS && forced.length > 0) {
    return forced.shift();
  }
  return faker.number.int({ min: -5, max: everyDays - 1 });
}

// Backwards from the next due day, so the latest completion plus everyDays is nextDueAt by construction.
// Newest first; every day lies in [today - 59, today - 1].
function elasticDays(everyDays, offset, today, faker) {
  const days = [];
  let day = offset - everyDays;
  while (day >= 1 - HISTORY_DAYS) {
    days.push(addDays(today, day));
    const jitter = everyDays >= 3 ? faker.number.int({ min: -1, max: 1 }) : 0;
    day -= everyDays + jitter;
  }
  return { days, next: addDays(today, offset) };
}

// Every occurrence from 60 days ago up to yesterday, newest first; the first occurrence from today on is due next.
function fixedDays(recurrence, today, timeZone) {
  const days = [];
  let cursor = addDays(today, -HISTORY_DAYS);
  for (;;) {
    const occurrence = nextDueAt(
      recurrence,
      startOfDay(cursor, timeZone),
      timeZone,
    );
    if (occurrence === null) {
      return { days: days.reverse(), next: null };
    }
    cursor = dayKey(occurrence, timeZone);
    if (cursor >= today) {
      return { days: days.reverse(), next: cursor };
    }
    days.push(cursor);
  }
}

function completion(chore, day, statuses, { members, timeZone, faker }) {
  const status = faker.helpers.weightedArrayElement(statuses);
  const uid =
    chore.assignee ?? faker.helpers.arrayElement(Object.keys(members));
  // 08:00 to 21:59 local stays on the same calendar day, even on a summer-time change day.
  const minutesIntoDay = faker.number.int({ min: 8 * 60, max: 22 * 60 - 1 });
  return {
    id: `${chore.id}--${day}`,
    chore: { id: chore.id, title: chore.title },
    room: chore.room,
    by: { uid, name: members[uid].name },
    status,
    doneAt: new Date(
      startOfDay(day, timeZone).getTime() + minutesIntoDay * 60 * 1000,
    ),
    minutes: completedMinutes(chore.minutes, status),
  };
}

function completedMinutes(minutes, status) {
  if (status === "done") {
    return minutes;
  }
  return status === "partial" ? Math.round(minutes / 2) : 0;
}
