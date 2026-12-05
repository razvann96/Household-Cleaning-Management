import { dayKey, startOfDay } from "../dates.js";
import { getDb } from "./firestore.js";
import {
  linkHouseholdInTransaction,
  readProfileInTransaction,
} from "./users.js";

const toIso = (timestamp) => timestamp?.toDate().toISOString() ?? null;

// Firestore's limit of writes per batch.
export const MAX_BATCH = 500;
const SUBCOLLECTIONS = ["rooms", "chores", "completions"];
export const MAX_OWNED = 10;
const DATE_FIELDS = ["nextDueAt", "lastDoneAt"];

// Explicit pick: memberIds is an internal index and never leaves this module (API-9).
function toHousehold(id, { name, timezone, ownerId, members }) {
  return { id, name, timezone, ownerId, members };
}

// The same calendar day in the new zone: a chore due on 10 December stays due on 10 December (DATA-9).
// Values read from Firestore are Timestamps, which Intl.DateTimeFormat does not format.
const reanchor = (timestamp, fromZone, toZone) =>
  startOfDay(dayKey(timestamp.toDate(), fromZone), toZone);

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
      const data = snapshot.data();
      return {
        household: toHousehold(snapshot.id, data),
        isMember: (data.memberIds ?? []).includes(uid),
      };
    },
    // Check and write in one transaction (DATA-5): a profile is required and a user owns at most
    // MAX_OWNED households. `build(profile)` returns { household, rooms, chores } with record IDs.
    // Returns { household } or { conflict: "profile" | "limit" }.
    async createHousehold({ uid, build }) {
      const db = getDb(projectId);
      const ref = db.collection("households").doc(); // an auto-ID matches ID_PATTERN
      // An ownerId query, not memberIds: a member of other households may still create one.
      const owned = db
        .collection("households")
        .where("ownerId", "==", uid)
        .select()
        .limit(MAX_OWNED);
      return db.runTransaction(async (tx) => {
        // All reads first. Both conflict with a parallel create by the same user, which writes the profile.
        const profile = await readProfileInTransaction(tx, projectId, uid);
        if (!profile) {
          return { conflict: "profile" };
        }
        if ((await tx.get(owned)).size >= MAX_OWNED) {
          return { conflict: "limit" };
        }
        const { household: data, rooms, chores } = build(profile);
        tx.set(ref, data);
        for (const { id, ...room } of rooms) {
          tx.set(ref.collection("rooms").doc(id), room);
        }
        for (const { id, ...chore } of chores) {
          tx.set(ref.collection("chores").doc(id), chore);
        }
        linkHouseholdInTransaction(tx, projectId, uid, ref.id);
        return { household: toHousehold(ref.id, data) };
      });
    },
    // Changes only the given fields (DATA-6); null when the household does not exist. A new time zone
    // moves every chore date to the same calendar day in that zone, in the same transaction.
    async updateHousehold(householdId, changes) {
      const ref = household(householdId);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        if (!snapshot.exists) {
          return null;
        }
        const data = snapshot.data();
        const zoneChanged =
          changes.timezone !== undefined && changes.timezone !== data.timezone;
        const chores = zoneChanged
          ? (await tx.get(ref.collection("chores"))).docs
          : [];
        tx.update(ref, changes);
        for (const chore of chores) {
          const dates = {};
          for (const field of DATE_FIELDS) {
            const value = chore.get(field);
            if (value) {
              dates[field] = reanchor(value, data.timezone, changes.timezone);
            }
          }
          if (Object.keys(dates).length > 0) {
            tx.update(chore.ref, dates);
          }
        }
        return toHousehold(snapshot.id, { ...data, ...changes });
      });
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
