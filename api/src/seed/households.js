import { fakerRO as faker } from "@faker-js/faker";
import { buildHistory } from "./history.js";

const DEMO = [
  {
    id: "demo-apartment",
    name: "Apartament demo",
    template: "apartment",
    members: 3,
  },
  {
    id: "demo-studio",
    name: "Garsonieră demo",
    template: "studio",
    members: 1,
  },
];
// A fixed seed with an exactly pinned Faker version gives the same data for the same "now" (R10).
const SEED = 20261204;
const TIME_ZONE = "Europe/Bucharest";
const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

// The demo households, each as { id, household, rooms, chores, completions }; records carry their
// id and plain Dates. Pure: no clock and no I/O, every date comes from `now` (JS-8).
export function generateDemoHouseholds({ catalog, names, now }) {
  faker.seed(SEED);
  return DEMO.map((demo) => generateHousehold(demo, { catalog, names, now }));
}

function generateHousehold(demo, { catalog, names, now }) {
  // TODO(TD-seed-data-1): fake uids with no Auth user or users/{uid} profile (auth-api).
  const memberIds = Array.from(
    { length: demo.members },
    (_, index) => `${demo.id}-${index + 1}`,
  );
  const members = Object.fromEntries(
    memberIds.map((uid, index) => [
      uid,
      { name: faker.person.fullName(), role: index === 0 ? "owner" : "member" },
    ]),
  );
  const template = catalog.templates.find(({ id }) => id === demo.template);
  const rooms = buildRooms(template, names);
  const defaults = withFixedRules(
    rooms.flatMap((room) => buildChores(room, catalog, names, memberIds)),
  );
  const { chores, completions } = buildHistory({
    chores: defaults,
    members,
    now,
    timeZone: TIME_ZONE,
    faker,
  });
  return {
    id: demo.id,
    household: {
      name: demo.name,
      timezone: TIME_ZONE,
      ownerId: memberIds[0],
      members,
      memberIds,
    },
    rooms: rooms.map((room) => ({
      ...room,
      choreCount: chores.filter((chore) => chore.room.id === room.id).length,
    })),
    chores,
    completions,
  };
}

// Template order; a room type that repeats gets "-2", "-3"... so every room ID is unique.
function buildRooms(template, names) {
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
function buildChores(room, catalog, names, memberIds) {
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
    assignee: faker.helpers.arrayElement([...memberIds, null]), // null: the shared pool
  }));
}

// Every second weekly chore gets a fixed weekday and every second monthly one a fixed day of the month (R6).
function withFixedRules(chores) {
  const seen = { 7: 0, 30: 0 };
  return chores.map((chore) => {
    const { everyDays } = chore.recurrence;
    if (everyDays !== 7 && everyDays !== 30) {
      return chore;
    }
    seen[everyDays] += 1;
    if (seen[everyDays] % 2 === 1) {
      return chore; // the first, third... keep the catalog's elastic rule
    }
    const rule =
      everyDays === 7
        ? `FREQ=WEEKLY;BYDAY=${faker.helpers.arrayElement(WEEKDAYS)}`
        : `FREQ=MONTHLY;BYMONTHDAY=${faker.number.int({ min: 1, max: 28 })}`;
    return { ...chore, recurrence: { type: "fixed", rule } };
  });
}
