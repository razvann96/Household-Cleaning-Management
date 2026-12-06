// Builds a household's rooms and chores from a catalog template. Production code imports this file,
// so it must never import @faker-js/faker, a dev dependency; the demo seed adds its random parts itself.
import { addDays, dayKey, startOfDay } from "../dates.js";
import { nextDueAt } from "../recurrence.js";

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
}) {
  const template = catalog.templates.find(({ id }) => id === templateId);
  const rooms = buildRooms(template, names);
  const chores = scheduleChores(
    rooms.flatMap((room) => buildChores(room, catalog, names)),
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
