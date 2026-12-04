// Copies the default chores into every room, so one document read gives the whole tree (DATA-3).
// Arrays of maps that hold arrays are fine in Firestore; an array is never directly inside an array.
export function buildTemplateDocument(catalog, template) {
  const choresOf = (field, id) =>
    catalog.chores.filter((chore) => chore[field] === id);
  return {
    roomTypes: template.rooms.map((room) => room.roomType), // the summary read with select()
    rooms: template.rooms.map((room) => ({
      roomType: room.roomType,
      chores: choresOf("roomType", room.roomType),
      appliances: room.appliances.map((appliance) => ({
        appliance,
        chores: choresOf("appliance", appliance),
      })),
    })),
  };
}
