// Builds a household's rooms and chores from a catalog template. Production code imports this file,
// so it must never import @faker-js/faker, a dev dependency; the demo seed adds its random parts itself.
import { addDays, dayKey, startOfDay } from "../dates.js";
import { nextDueAt } from "../recurrence.js";
import { checkFixedRule } from "../validation/chores.js";

// A new household from a template, as { household, rooms, chores }; records carry their id, dates
// are Dates. Pure: every date comes from `now` (JS-8).
export function buildNewHousehold({
  catalog,
  names,
  templateId,
  name,
  timezone,
  owner,
  now,
  exclude = {},
}) {
  const template = catalog.templates.find(({ id }) => id === templateId);
  const rooms = withoutExcluded(buildRooms(template, names), exclude);
  const dropped = new Set(exclude.chores ?? []);
  const chores = scheduleChores(
    rooms
      .flatMap((room) => buildChores(room, catalog, names))
      .filter(({ id }) => !dropped.has(id)),
    dayKey(now, timezone),
    timezone,
  );
  return {
    household: {
      name,
      timezone,
      ownerId: owner.uid,
      members: { [owner.uid]: { name: owner.name, role: "owner" } },
      memberIds: [owner.uid],
    },
    rooms: rooms.map((room) => ({
      ...room,
      choreCount: chores.filter((chore) => chore.room.id === room.id).length,
    })),
    chores,
  };
}

// The rooms and appliances a household keeps; the chores of a dropped room or appliance go with
// them, because buildChores reads them from the room. `exclude.chores` is filtered by the caller.
function withoutExcluded(rooms, { rooms: noRooms = [], appliances = [] }) {
  const noRoom = new Set(noRooms);
  const noAppliance = new Set(appliances.map((a) => `${a.roomId}/${a.type}`));
  return rooms
    .filter((room) => !noRoom.has(room.id))
    .map((room) => ({
      ...room,
      appliances: room.appliances.filter(
        ({ type }) => !noAppliance.has(`${room.id}/${type}`),
      ),
    }));
}

// The IDs a template builds, for checking what a request leaves out: room IDs, appliances as
// "<roomId>/<type>" and chore IDs.
export function templateIds(template, catalog, names) {
  const rooms = buildRooms(template, names);
  return {
    rooms: new Set(rooms.map(({ id }) => id)),
    appliances: new Set(
      rooms.flatMap((room) =>
        room.appliances.map(({ type }) => `${room.id}/${type}`),
      ),
    ),
    chores: new Set(
      rooms.flatMap((room) =>
        buildChores(room, catalog, names).map(({ id }) => id),
      ),
    ),
  };
}

// A room of a catalog type, with its default chores staggered among themselves only (D55).
// A new room has no appliances; they are added one by one (`buildNewAppliance`).
export function buildNewRoom({
  catalog,
  names,
  roomId,
  type,
  name,
  timezone,
  now,
}) {
  const room = {
    id: roomId,
    name: name ?? names.roomTypes[type],
    type,
    appliances: [],
  };
  const chores = scheduleChores(
    buildChores(room, catalog, names),
    dayKey(now, timezone),
    timezone,
  );
  return { room: { ...room, choreCount: chores.length }, chores };
}

// An appliance of a catalog type for an existing room, with its catalog chores staggered among
// themselves only (D55). `room` is the stored { id, name, type }.
export function buildNewAppliance({
  catalog,
  names,
  room,
  type,
  name,
  timezone,
  now,
}) {
  const appliance = { type, name: name ?? names.appliances[type] };
  // Room chores have `appliance: null`; only the new appliance's chores are kept.
  const built = buildChores(
    { ...room, appliances: [appliance] },
    catalog,
    names,
  ).filter((chore) => chore.appliance !== null);
  return {
    appliance,
    chores: scheduleChores(built, dayKey(now, timezone), timezone),
  };
}

// A custom chore, without ID, in the field order of the catalog chores. `input` is the parsed body
// without roomId and applianceType; `room` and `appliance` are copies of the stored room (DATA-3).
// A fixed chore is due on `since`, its rule's first day from `dueOn` or today; any other on `dueOn`,
// else today (`today`, a day key in `timezone`). Pure, no clock (JS-8).
export function buildNewChore({ input, room, appliance, timezone, today }) {
  const { dueOn, ...fields } = input;
  return {
    title: fields.title,
    action: fields.action,
    room,
    appliance,
    recurrence: fields.recurrence,
    minutes: fields.minutes,
    effort: fields.effort,
    importance: fields.importance,
    notify: fields.notify,
    assignee: fields.assignee,
    lastDoneAt: null,
    nextDueAt: startOfDay(fields.recurrence.since ?? dueOn ?? today, timezone),
  };
}

// A resent recurrence equal to the stored one (since ignored) is no change: it must not reschedule.
const sameRule = (a, b) =>
  a.type === b.type && a.everyDays === b.everyDays && a.rule === b.rule;

// The changes of a chore patch, without room and appliance: { changes } or { fields: { dueOn } }.
// `input` is the parsed body without roomId and applianceType; `stored` the stored chore, its dates
// Dates or null; `today` a day key in `timezone`. dueOn sets the next due day (a fixed rule's first day
// from it); a new recurrence alone reschedules from history. Pure, no clock (JS-8).
export function buildChoreChanges({ input, stored, timezone, today }) {
  const { dueOn, recurrence: given, ...fields } = input;
  if (dueOn === undefined) {
    if (given === undefined || sameRule(given, stored.recurrence)) {
      return { changes: fields };
    }
    const next = fromHistory(given, stored, timezone, today);
    return { changes: { ...fields, recurrence: given, nextDueAt: next } };
  }
  const recurrence = given ?? stored.recurrence;
  if (recurrence.type !== "fixed") {
    return {
      changes: {
        ...fields,
        recurrence,
        nextDueAt: startOfDay(dueOn, timezone),
      },
    };
  }
  // A new rule already has its since from dueOn (the parser); the stored rule is searched again.
  const checked = given
    ? { value: given }
    : checkFixedRule(recurrence.rule, dueOn, today);
  if (checked.error) {
    return { fields: { dueOn: checked.error } };
  }
  return {
    changes: {
      ...fields,
      recurrence: checked.value,
      nextDueAt: startOfDay(checked.value.since, timezone),
    },
  };
}

// A new recurrence without dueOn: fixed from its first day from today (since); elastic from the last
// completion, which may be overdue; otherwise the current due day stays, or today when there is none.
function fromHistory(recurrence, stored, timezone, today) {
  if (recurrence.type === "fixed") {
    return startOfDay(recurrence.since, timezone);
  }
  if (recurrence.type === "elastic" && stored.lastDoneAt) {
    return nextDueAt(recurrence, stored.lastDoneAt, timezone);
  }
  return stored.nextDueAt ?? startOfDay(today, timezone);
}

// Never done, first due days from `today` (a day key in `timeZone`): the elastic chores of one interval
// are spread over its first cycle, counted within `built` only.
export function scheduleChores(built, today, timeZone) {
  const groupSize = new Map();
  for (const { recurrence } of built) {
    if (recurrence.type === "elastic") {
      groupSize.set(
        recurrence.everyDays,
        (groupSize.get(recurrence.everyDays) ?? 0) + 1,
      );
    }
  }
  const slots = new Map();
  return built.map((chore) => {
    const { everyDays } = chore.recurrence;
    const slot = slots.get(everyDays) ?? 0;
    slots.set(everyDays, slot + 1);
    return {
      ...chore,
      lastDoneAt: null,
      nextDueAt: firstDueAt(
        chore.recurrence,
        slot,
        groupSize.get(everyDays),
        today,
        timeZone,
      ),
    };
  });
}

// Elastic: the k chores of one interval spread evenly over its whole first cycle (slot 0..k-1 → offset
// 0..everyDays-1), so rare jobs do not arrive in one wave; daily ones are all due today. Fixed: first
// occurrence from today on (nextDueAt is strictly after the day of `after`, so it starts from yesterday).
// `today` is a day key (YYYY-MM-DD) in `timeZone`.
export function firstDueAt(recurrence, slot, groupSize, today, timeZone) {
  if (recurrence.type === "fixed") {
    return nextDueAt(
      recurrence,
      startOfDay(addDays(today, -1), timeZone),
      timeZone,
    );
  }
  const offset = Math.floor((slot * recurrence.everyDays) / groupSize);
  return startOfDay(addDays(today, offset), timeZone);
}

// Template order; a room type that repeats gets "-2", "-3"... so every room ID is unique.
export function buildRooms(template, names) {
  const seen = {};
  return template.rooms.map(({ roomType, appliances }) => {
    seen[roomType] = (seen[roomType] ?? 0) + 1;
    return {
      id: seen[roomType] === 1 ? roomType : `${roomType}-${seen[roomType]}`,
      name: names.roomTypes[roomType],
      type: roomType,
      appliances: appliances.map((type) => ({
        type,
        name: names.appliances[type],
      })),
    };
  });
}

// The room type's chores, then each appliance's: the selection buildTemplateDocument makes.
export function buildChores(room, catalog, names) {
  const roomChores = catalog.chores
    .filter((chore) => chore.roomType === room.type)
    .map((chore) => [chore, null]);
  const applianceChores = room.appliances.flatMap((appliance) =>
    catalog.chores
      .filter((chore) => chore.appliance === appliance.type)
      .map((chore) => [chore, appliance]),
  );
  return [...roomChores, ...applianceChores].map(([chore, appliance]) => ({
    // The room in the ID keeps it unique when an appliance, such as windows, is in several rooms.
    id: `${room.id}--${chore.id}`,
    title: names.chores[chore.id],
    action: chore.action,
    room: { id: room.id, name: room.name },
    appliance,
    recurrence: chore.recurrence,
    minutes: chore.minutes,
    effort: chore.effort,
    importance: chore.importance,
    notify: chore.notify,
    assignee: null, // null: the shared pool
  }));
}
