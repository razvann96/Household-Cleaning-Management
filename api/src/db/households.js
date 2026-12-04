import { getDb } from "./firestore.js";

const toIso = (timestamp) => timestamp?.toDate().toISOString() ?? null;

// getDb runs inside each method, not here, so an app without a project ID still starts (D20).
export function createHouseholdStore(projectId) {
  const household = (householdId) =>
    getDb(projectId).collection("households").doc(householdId);
  return {
    async getHousehold(householdId) {
      const snapshot = await household(householdId).get();
      if (!snapshot.exists) {
        return null;
      }
      // Explicit pick: memberIds is an internal index and never leaves this module (API-9).
      const { name, timezone, ownerId, members } = snapshot.data();
      return { id: snapshot.id, name, timezone, ownerId, members };
    },
    async listRooms(householdId) {
      const snapshot = await household(householdId)
        .collection("rooms")
        .orderBy("name")
        .get();
      return snapshot.docs.map(toRoom);
    },
    async getRoom(householdId, roomId) {
      const snapshot = await household(householdId)
        .collection("rooms")
        .doc(roomId)
        .get();
      return snapshot.exists ? toRoom(snapshot) : null;
    },
    // Sorted in memory: orderBy("nextDueAt") would drop chores that have no such field.
    async listChores(householdId) {
      const snapshot = await household(householdId).collection("chores").get();
      return snapshot.docs.map(toChore).sort(byNextDueAt);
    },
  };
}

function toRoom(snapshot) {
  const { name, type, appliances, choreCount } = snapshot.data();
  return {
    id: snapshot.id,
    name,
    type,
    appliances: appliances ?? [],
    choreCount: choreCount ?? 0,
  };
}

function toChore(snapshot) {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    ...data,
    lastDoneAt: toIso(data.lastDoneAt),
    nextDueAt: toIso(data.nextDueAt),
  };
}

function byNextDueAt(a, b) {
  if (a.nextDueAt === b.nextDueAt) {
    return 0;
  }
  if (a.nextDueAt === null) {
    return 1; // never-due chores go last
  }
  if (b.nextDueAt === null) {
    return -1;
  }
  return a.nextDueAt < b.nextDueAt ? -1 : 1; // ISO strings of one format compare as dates
}
