// Builds a household's rooms and chores from a catalog template. Production code imports this file,
// so it must never import @faker-js/faker, a dev dependency; the demo seed adds its random parts itself.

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
