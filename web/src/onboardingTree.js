// The rooms, appliances and chores a template builds, as a tree the user can untick, and the
// `exclude` body that leaves the unticked ones out. IDs follow buildRooms and buildChores in
// api/src/catalog/build.js: a room type that repeats gets "-2", "-3"...; a chore is
// "<roomId>--<catalogChoreId>". Pure, no Vue (JS-8).

// `template` is the document of GET /catalog/templates/:id; `name` gives the titles:
// { room(type, n), appliance(type), chore(id) }, n being the room's number among its type.
export function buildTree(template, name) {
  const seen = {};
  return template.rooms.map(({ roomType, chores, appliances }) => {
    seen[roomType] = (seen[roomType] ?? 0) + 1;
    const n = seen[roomType];
    const roomId = n === 1 ? roomType : `${roomType}-${n}`;
    const choreNode = ({ id }) => ({
      id: `${roomId}--${id}`,
      title: name.chore(id),
    });
    return {
      id: `room:${roomId}`,
      roomId,
      title: name.room(roomType, n),
      children: [
        ...chores.map(choreNode),
        ...appliances.map(({ appliance, chores: applianceChores }) => ({
          id: `appliance:${roomId}/${appliance}`,
          roomId,
          type: appliance,
          title: name.appliance(appliance),
          children: applianceChores.map(choreNode),
        })),
      ],
    };
  });
}

// Every node ID: the initial selection (all ticked).
export function allIds(tree) {
  return tree.flatMap((node) => [node.id, ...allIds(node.children ?? [])]);
}

// The `exclude` of the POST body for the ticked IDs (a Set), or null when nothing is unticked.
// With the classic selection strategy a partly ticked parent is missing from the selection, so a
// node counts as ticked when it or any descendant is selected.
export function excludeOf(tree, selected) {
  const ticked = (node) =>
    selected.has(node.id) || (node.children ?? []).some(ticked);
  const exclude = { rooms: [], appliances: [], chores: [] };
  for (const room of tree) {
    if (!ticked(room)) {
      exclude.rooms.push(room.roomId);
      continue;
    }
    for (const child of room.children) {
      if (!ticked(child)) {
        if (child.type) {
          exclude.appliances.push({ roomId: room.roomId, type: child.type });
        } else {
          exclude.chores.push(child.id);
        }
      } else if (child.type) {
        exclude.chores.push(
          ...child.children.filter((c) => !ticked(c)).map((c) => c.id),
        );
      }
    }
  }
  const kept = Object.entries(exclude).filter(([, list]) => list.length);
  return kept.length ? Object.fromEntries(kept) : null;
}

// The rooms and chores of the household that `exclude` (as excludeOf returns it) would create.
export function countKept(tree, exclude) {
  const noRoom = new Set(exclude?.rooms);
  const noAppliance = new Set(
    (exclude?.appliances ?? []).map((a) => `${a.roomId}/${a.type}`),
  );
  const noChore = new Set(exclude?.chores);
  let rooms = 0;
  let chores = 0;
  for (const room of tree) {
    if (noRoom.has(room.roomId)) {
      continue;
    }
    rooms += 1;
    for (const child of room.children) {
      if (child.type) {
        if (!noAppliance.has(`${room.roomId}/${child.type}`)) {
          chores += child.children.filter((c) => !noChore.has(c.id)).length;
        }
      } else if (!noChore.has(child.id)) {
        chores += 1;
      }
    }
  }
  return { rooms, chores };
}
