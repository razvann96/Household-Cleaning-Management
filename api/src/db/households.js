import { getDb } from "./firestore.js";

const toIso = (timestamp) => timestamp?.toDate().toISOString() ?? null;

// Firestore's limit of writes per batch.
export const MAX_BATCH = 500;
const SUBCOLLECTIONS = ["rooms", "chores", "completions"];

// getDb runs inside each method, not here, so an app without a project ID still starts (D20).
export function createHouseholdStore(projectId) {
  const household = (householdId) =>
    getDb(projectId).collection("households").doc(householdId);
  return {
    // One read for the household and the membership check; null when the household does not exist.
    async getMemberHousehold(householdId, uid) {
      const snapshot = await household(householdId).get();
      if (!snapshot.exists) {
        return null;
      }
      // Explicit pick: memberIds is an internal index and never leaves this module (API-9).
      const { name, timezone, ownerId, members, memberIds } = snapshot.data();
      return {
        household: { id: snapshot.id, name, timezone, ownerId, members },
        isMember: (memberIds ?? []).includes(uid),
      };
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
    // Deletes the household with all its subcollections, then writes it again; for the demo seed.
    // Records carry their document ID in `id`; Dates are stored as Timestamps.
    async replaceHousehold({ id, household: data, ...lists }) {
      const db = getDb(projectId);
      const ref = household(id);
      const writes = [[ref, data]];
      for (const name of SUBCOLLECTIONS) {
        for (const { id: docId, ...fields } of lists[name]) {
          writes.push([ref.collection(name).doc(docId), fields]);
        }
      }
      await db.recursiveDelete(ref);
      for (let start = 0; start < writes.length; start += MAX_BATCH) {
        const batch = db.batch();
        writes
          .slice(start, start + MAX_BATCH)
          .forEach(([docRef, fields]) => batch.set(docRef, fields));
        // Not atomic across batches: a failed run is repaired by the next one, which deletes first.
        await batch.commit();
      }
      return Object.fromEntries(
        SUBCOLLECTIONS.map((name) => [name, lists[name].length]),
      );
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
