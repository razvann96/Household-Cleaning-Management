import { FieldPath, FieldValue } from "firebase-admin/firestore";
import { dayKey, startOfDay } from "../dates.js";
import { getDb } from "./firestore.js";
import {
  linkHouseholdInTransaction,
  readProfileInTransaction,
  unlinkHouseholdInTransaction,
} from "./users.js";

// A stored Timestamp, a Date about to be written, or null.
const toIso = (value) => (value?.toDate?.() ?? value)?.toISOString() ?? null;
const toDate = (timestamp) => timestamp?.toDate() ?? null;

// Firestore's limit of writes per batch.
export const MAX_BATCH = 500;
const SUBCOLLECTIONS = ["rooms", "chores", "completions"];
export const MAX_OWNED = 10;
// Bounds the members map, read with every household.
export const MAX_MEMBERS = 10;
// Bounds the rooms list; the chores are bounded by MAX_CHORES.
export const MAX_ROOMS = 30;
// Bounds the time zone change transaction (10 MiB, 270 s), the in-memory chore reads (D28) and the
// daily plan.
export const MAX_CHORES = 400;
// The history filters and the completion fields they compare; only the store knows the layout.
const FILTER_FIELDS = { roomId: "room.id", choreId: "chore.id", uid: "by.uid" };
const DATE_FIELDS = ["nextDueAt", "lastDoneAt"];

// Explicit pick: memberIds is an internal index and never leaves this module (API-9).
function toHousehold(id, { name, timezone, ownerId, members }) {
  return { id, name, timezone, ownerId, members };
}

// The same calendar day in the new zone: a chore due on 10 December stays due on 10 December (DATA-9).
// Values read from Firestore are Timestamps, which Intl.DateTimeFormat does not format.
const reanchor = (timestamp, fromZone, toZone) =>
  startOfDay(dayKey(timestamp.toDate(), fromZone), toZone);

const householdRef = (projectId, householdId) =>
  getDb(projectId).collection("households").doc(householdId);

// For other stores, so only this module knows the households collection (DATA-1). The stored data,
// memberIds included, or null; callers never send it to a client (API-9).
export async function readHouseholdInTransaction(tx, projectId, householdId) {
  const snapshot = await tx.get(householdRef(projectId, householdId));
  return snapshot.exists ? snapshot.data() : null;
}

export async function readHousehold(projectId, householdId) {
  const snapshot = await householdRef(projectId, householdId).get();
  return snapshot.exists ? snapshot.data() : null;
}

// A FieldPath, not a dotted string, so a uid is never read as a path.
export function addMemberInTransaction(
  tx,
  projectId,
  householdId,
  uid,
  member,
) {
  tx.update(
    householdRef(projectId, householdId),
    new FieldPath("members", uid),
    member,
    "memberIds",
    FieldValue.arrayUnion(uid),
  );
}

// For the users store (DATA-1, DATA-8): the caller's name in each listed household that still lists
// them, reads before writes. Missing and stale households and equal names are not written (R3, R4).
// Only the name field: a listed member always has an entry, written with memberIds by every flow.
export async function refreshMemberNameInTransaction(
  tx,
  projectId,
  uid,
  householdIds,
  name,
) {
  if (householdIds.length === 0) {
    return; // getAll needs at least one reference
  }
  const snapshots = await tx.getAll(
    ...householdIds.map((id) => householdRef(projectId, id)),
  );
  const path = new FieldPath("members", uid, "name");
  for (const snapshot of snapshots) {
    if (
      snapshot.exists &&
      (snapshot.get("memberIds") ?? []).includes(uid) &&
      snapshot.get(path) !== name
    ) {
      tx.update(snapshot.ref, path, name);
    }
  }
}

// getDb runs inside each method, not here, so an app without a project ID still starts (D20).
export function createHouseholdStore(projectId) {
  const household = (householdId) => householdRef(projectId, householdId);
  // The chores of a room, found by their copy of it (single-field index, automatic); only the refs
  // and the given fields.
  const roomChores = (householdId, roomId, ...fields) =>
    household(householdId)
      .collection("chores")
      .where("room.id", "==", roomId)
      .select(...fields);
  // The room and its chores (each with its `appliance` copy), read first in a transaction (DATA-5).
  // The whole `appliance` map (null or { type, name }) avoids a nested field mask.
  async function readRoom(tx, householdId, roomId) {
    const roomRef = household(householdId).collection("rooms").doc(roomId);
    const snapshot = await tx.get(roomRef);
    if (!snapshot.exists) {
      return null;
    }
    const chores = (await tx.get(roomChores(householdId, roomId, "appliance")))
      .docs;
    return { roomRef, data: snapshot.data(), chores };
  }
  // At most MAX_CHORES refs, read in a transaction: its size is the household's chore count up to the cap.
  const choreCap = (householdId) =>
    household(householdId).collection("chores").select().limit(MAX_CHORES);
  // "Has chores" is this filter on the query, never the stored choreCount (KI-read-api-2, D59).
  const ofType = (chores, type) =>
    chores.filter((chore) => chore.get("appliance")?.type === type);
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
    // The caller's households in householdIds order; missing ones and ones that no longer list the
    // caller are skipped (R2). Explicit pick: no members map, no memberIds (API-9).
    async listMemberHouseholds(uid, householdIds) {
      // getAll needs at least one reference.
      if (householdIds.length === 0) {
        return [];
      }
      // getAll keeps the request order.
      const snapshots = await getDb(projectId).getAll(
        ...householdIds.map(household),
      );
      return snapshots
        .filter((s) => s.exists && (s.get("memberIds") ?? []).includes(uid))
        .map((s) => ({
          id: s.id,
          name: s.get("name"),
          role: s.get("members")[uid].role,
        }));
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
    // Changes only the given fields (DATA-6). A new time zone moves every chore date to the same
    // calendar day in that zone, in the same transaction. A new ownerId swaps the two roles; the
    // owner check runs again on the snapshot, as requireRole read it before the transaction (DATA-5),
    // and the new owner must be a member. Returns null (no household), { forbidden: true },
    // { notMember: true } or { household }; nothing is written unless it is { household }.
    async updateHousehold(householdId, changes, by) {
      const ref = household(householdId);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        if (!snapshot.exists) {
          return null;
        }
        const data = snapshot.data();
        const { ownerId, ...fields } = changes;
        // The current owner as ownerId changes nothing (R10).
        const transfer = ownerId !== undefined && ownerId !== data.ownerId;
        if (transfer && data.ownerId !== by) {
          return { forbidden: true };
        }
        if (transfer && !(data.memberIds ?? []).includes(ownerId)) {
          return { notMember: true };
        }
        const zoneChanged =
          fields.timezone !== undefined && fields.timezone !== data.timezone;
        const chores = zoneChanged
          ? (await tx.get(ref.collection("chores"))).docs
          : [];
        const members = { ...data.members };
        const pairs = Object.entries(fields);
        if (transfer) {
          // The snapshot's owner is demoted, not the caller (R9); FieldPaths, as uids are not paths.
          members[data.ownerId] = { ...members[data.ownerId], role: "member" };
          members[ownerId] = { ...members[ownerId], role: "owner" };
          pairs.push(
            ["ownerId", ownerId],
            [new FieldPath("members", data.ownerId, "role"), "member"],
            [new FieldPath("members", ownerId, "role"), "owner"],
          );
        }
        if (pairs.length > 0) {
          tx.update(ref, ...pairs.flat());
        }
        for (const chore of chores) {
          const dates = {};
          for (const field of DATE_FIELDS) {
            const value = chore.get(field);
            if (value) {
              dates[field] = reanchor(value, data.timezone, fields.timezone);
            }
          }
          if (Object.keys(dates).length > 0) {
            tx.update(chore.ref, dates);
          }
        }
        return {
          household: toHousehold(snapshot.id, {
            ...data,
            ...fields,
            ownerId: transfer ? ownerId : data.ownerId,
            members,
          }),
        };
      });
    },
    // A member leaves (uid === by) or the owner removes one, in one transaction (DATA-5): every check
    // runs on the snapshot, in D44 order, and every read comes before the first write. An owner who
    // leaves hands the household to the first remaining member (R7); the member's chores go to the
    // shared pool (R6) and the household leaves their profile (R5). Returns null (no household),
    // { forbidden: true }, { notMember: true }, { conflict: "sole" } or { removed: true }.
    async removeMember(householdId, { uid, by }) {
      const ref = household(householdId);
      const assigned = ref
        .collection("chores")
        .where("assignee", "==", uid)
        .select()
        .limit(MAX_CHORES);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        if (!snapshot.exists) {
          return null;
        }
        const { ownerId, memberIds = [] } = snapshot.data();
        if (uid !== by && ownerId !== by) {
          return { forbidden: true };
        }
        // memberIds, never members[uid], which is truthy for a uid such as "constructor". Only after
        // this check does the uid become a document ID (the profile read) or a path (SEC-9).
        if (!memberIds.includes(uid)) {
          return { notMember: true };
        }
        if (memberIds.length === 1) {
          return { conflict: "sole" };
        }
        const chores = (await tx.get(assigned)).docs;
        const profile = await readProfileInTransaction(tx, projectId, uid);
        // FieldPaths, so a uid is never read as a dotted path (as in addMemberInTransaction).
        const updates = [
          new FieldPath("members", uid),
          FieldValue.delete(),
          "memberIds",
          FieldValue.arrayRemove(uid),
        ];
        if (ownerId === uid) {
          const heir = memberIds.find((id) => id !== uid);
          updates.push(
            "ownerId",
            heir,
            new FieldPath("members", heir, "role"),
            "owner",
          );
        }
        tx.update(ref, ...updates);
        for (const chore of chores) {
          tx.update(chore.ref, { assignee: null });
        }
        if (profile) {
          unlinkHouseholdInTransaction(
            tx,
            projectId,
            uid,
            householdId,
            profile.currentHouseholdId === householdId,
          );
        }
        return { removed: true };
      });
    },
    async listRooms(householdId) {
      const snapshot = await household(householdId)
        .collection("rooms")
        .orderBy("name")
        .get();
      return snapshot.docs.map((doc) => toRoom(doc.id, doc.data()));
    },
    async getRoom(householdId, roomId) {
      const snapshot = await household(householdId)
        .collection("rooms")
        .doc(roomId)
        .get();
      return snapshot.exists ? toRoom(snapshot.id, snapshot.data()) : null;
    },
    // One transaction (DATA-5): the household (current time zone; a parallel time zone change
    // conflicts), the profile (default names), the room and chore caps; then the room and its chores.
    // `build({ roomId, timezone, profile })` returns { room, chores } with record IDs.
    // Returns null (no household), { conflict: "limit" | "choreLimit" } or { room }.
    async createRoom({ householdId, uid, build }) {
      const ref = household(householdId);
      const roomRef = ref.collection("rooms").doc(); // an auto-ID matches ID_PATTERN
      const rooms = ref.collection("rooms").select().limit(MAX_ROOMS);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        if (!snapshot.exists) {
          return null;
        }
        // null without a profile: writing a room needs none, the names fall back to Romanian.
        const profile = await readProfileInTransaction(tx, projectId, uid);
        if ((await tx.get(rooms)).size >= MAX_ROOMS) {
          return { conflict: "limit" };
        }
        const choreTotal = (await tx.get(choreCap(householdId))).size;
        const {
          room: { id, ...room },
          chores,
        } = build({
          roomId: roomRef.id,
          timezone: snapshot.get("timezone"),
          profile,
        });
        if (choreTotal + chores.length > MAX_CHORES) {
          return { conflict: "choreLimit" };
        }
        tx.set(roomRef, room);
        for (const { id: choreId, ...chore } of chores) {
          tx.set(ref.collection("chores").doc(choreId), chore);
        }
        return { room: toRoom(id, room) };
      });
    },
    // The name and every chore's copy of it in one transaction (DATA-8); completions keep theirs,
    // a snapshot of what was done then. null when the room does not exist.
    async renameRoom(householdId, roomId, name) {
      const roomRef = household(householdId).collection("rooms").doc(roomId);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(roomRef);
        if (!snapshot.exists) {
          return null;
        }
        const chores = await tx.get(roomChores(householdId, roomId));
        tx.update(roomRef, { name });
        for (const chore of chores.docs) {
          tx.update(chore.ref, { "room.name": name });
        }
        return toRoom(roomId, { ...snapshot.data(), name });
      });
    },
    // "Has chores" is a query, never the stored choreCount (KI-read-api-2). Completions stay (history).
    // Returns null (no room), { conflict: "chores" } or { deleted: true }.
    async deleteRoom(householdId, roomId, { cascade }) {
      const roomRef = household(householdId).collection("rooms").doc(roomId);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(roomRef);
        if (!snapshot.exists) {
          return null;
        }
        const chores = await tx.get(roomChores(householdId, roomId));
        if (!chores.empty && !cascade) {
          return { conflict: "chores" };
        }
        for (const chore of chores.docs) {
          tx.delete(chore.ref);
        }
        tx.delete(roomRef);
        return { deleted: true };
      });
    },
    // One transaction (DATA-5): the household (current time zone), the room and its chores, the
    // profile (default names); then the appliance and its chores. choreCount is recomputed from the
    // chore query. `build({ room, timezone, profile })` returns { appliance, chores } with record IDs.
    // Returns { missing: "room" }, { conflict: "exists" | "choreLimit" } or { room }.
    async addAppliance({ householdId, roomId, uid, type, build }) {
      return getDb(projectId).runTransaction(async (tx) => {
        const householdSnapshot = await tx.get(household(householdId));
        const found =
          householdSnapshot.exists && (await readRoom(tx, householdId, roomId));
        if (!found) {
          return { missing: "room" };
        }
        // null without a profile: the names fall back to Romanian.
        const profile = await readProfileInTransaction(tx, projectId, uid);
        const appliances = found.data.appliances ?? [];
        if (appliances.some((item) => item.type === type)) {
          return { conflict: "exists" };
        }
        const choreTotal = (await tx.get(choreCap(householdId))).size;
        const { appliance, chores } = build({
          room: { id: roomId, name: found.data.name, type: found.data.type },
          timezone: householdSnapshot.get("timezone"),
          profile,
        });
        // A chore is never overwritten, its lastDoneAt is history. A built ID of this room is an
        // orphan chore (its appliance already gone): skipped, counted once. A built ID used in
        // another room is a moved chore (PATCH keeps IDs): the new chore gets an auto-ID instead.
        const existing = new Set(found.chores.map((doc) => doc.id));
        const added = chores.filter((chore) => !existing.has(chore.id));
        if (choreTotal + added.length > MAX_CHORES) {
          return { conflict: "choreLimit" };
        }
        const choresRef = household(householdId).collection("chores");
        // getAll needs at least one ref.
        const taken =
          added.length === 0
            ? []
            : await tx.getAll(...added.map(({ id }) => choresRef.doc(id)));
        const changes = {
          appliances: [...appliances, appliance],
          choreCount: existing.size + added.length,
        };
        tx.update(found.roomRef, changes);
        added.forEach(({ id, ...chore }, index) => {
          tx.set(
            taken[index].exists ? choresRef.doc() : choresRef.doc(id),
            chore,
          );
        });
        return { room: toRoom(roomId, { ...found.data, ...changes }) };
      });
    },
    // The name and every chore's copy of it in one transaction (DATA-8); completions keep theirs (D61).
    // Returns { missing: "room" | "appliance" } or { room }.
    async renameAppliance(householdId, roomId, type, name) {
      return getDb(projectId).runTransaction(async (tx) => {
        const found = await readRoom(tx, householdId, roomId);
        if (!found) {
          return { missing: "room" };
        }
        const appliances = found.data.appliances ?? [];
        if (!appliances.some((item) => item.type === type)) {
          return { missing: "appliance" };
        }
        const changes = {
          appliances: appliances.map((item) =>
            item.type === type ? { ...item, name } : item,
          ),
          choreCount: found.chores.length,
        };
        tx.update(found.roomRef, changes);
        for (const chore of ofType(found.chores, type)) {
          tx.update(chore.ref, { "appliance.name": name });
        }
        return { room: toRoom(roomId, { ...found.data, ...changes }) };
      });
    },
    // Completions stay (history). Returns { missing: "room" | "appliance" }, { conflict: "chores" }
    // or { deleted: true }.
    async deleteAppliance(householdId, roomId, type, { cascade }) {
      return getDb(projectId).runTransaction(async (tx) => {
        const found = await readRoom(tx, householdId, roomId);
        if (!found) {
          return { missing: "room" };
        }
        const appliances = found.data.appliances ?? [];
        if (!appliances.some((item) => item.type === type)) {
          return { missing: "appliance" };
        }
        const matching = ofType(found.chores, type);
        if (matching.length > 0 && !cascade) {
          return { conflict: "chores" };
        }
        for (const chore of matching) {
          tx.delete(chore.ref);
        }
        tx.update(found.roomRef, {
          appliances: appliances.filter((item) => item.type !== type),
          choreCount: found.chores.length - matching.length,
        });
        return { deleted: true };
      });
    },
    // One transaction, reads first (DATA-5): the household (its time zone; a parallel time zone change
    // conflicts), the room with its chores, the chore cap; then the chore and the room's choreCount,
    // recomputed from the query. `build({ room, appliance, timezone })` returns the chore without ID.
    // Returns null (no household), { missing: "roomId" | "applianceType" }, { conflict: "limit" }
    // or { chore }.
    async createChore({ householdId, roomId, applianceType, build }) {
      return getDb(projectId).runTransaction(async (tx) => {
        const householdSnapshot = await tx.get(household(householdId));
        if (!householdSnapshot.exists) {
          return null;
        }
        const found = await readRoom(tx, householdId, roomId);
        if (!found) {
          return { missing: "roomId" };
        }
        const appliance =
          applianceType === null
            ? null
            : (found.data.appliances ?? []).find(
                (item) => item.type === applianceType,
              );
        if (appliance === undefined) {
          return { missing: "applianceType" };
        }
        if ((await tx.get(choreCap(householdId))).size + 1 > MAX_CHORES) {
          return { conflict: "limit" };
        }
        const chore = build({
          room: { id: roomId, name: found.data.name },
          appliance: appliance && {
            type: appliance.type,
            name: appliance.name,
          },
          timezone: householdSnapshot.get("timezone"),
        });
        const choreRef = household(householdId).collection("chores").doc(); // an auto-ID matches ID_PATTERN
        tx.set(choreRef, chore);
        tx.update(found.roomRef, { choreCount: found.chores.length + 1 });
        return {
          chore: {
            id: choreRef.id,
            ...chore,
            nextDueAt: chore.nextDueAt.toISOString(),
          },
        };
      });
    },
    // Completions stay (history, D61). The room's choreCount is recomputed from the query, read before
    // the delete, so it still counts this chore. Returns null (no chore) or { deleted: true }.
    async deleteChore(householdId, choreId) {
      const choreRef = household(householdId).collection("chores").doc(choreId);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(choreRef);
        if (!snapshot.exists) {
          return null;
        }
        const roomId = snapshot.get("room")?.id;
        // An orphan chore (its room gone) has no room to update: tx.update on a missing document throws.
        const found = roomId ? await readRoom(tx, householdId, roomId) : null;
        tx.delete(choreRef);
        if (found) {
          tx.update(found.roomRef, { choreCount: found.chores.length - 1 });
        }
        return { deleted: true };
      });
    },
    // One transaction, reads first (DATA-5): the household (its time zone; a parallel time zone change
    // conflicts), the chore, then the rooms only when the place changes, so an orphan chore can still
    // be edited. A move keeps the chore ID (completions refer to it) and recounts both rooms from the
    // query, read before the write. `roomId` and `applianceType` are undefined when absent.
    // `build({ stored, timezone })` returns { changes } or { fields }. Returns null (no household),
    // { missing: "chore" | "roomId" | "applianceType" }, { fields } or { chore }.
    async updateChore({ householdId, choreId, roomId, applianceType, build }) {
      const choreRef = household(householdId).collection("chores").doc(choreId);
      return getDb(projectId).runTransaction(async (tx) => {
        const householdSnapshot = await tx.get(household(householdId));
        if (!householdSnapshot.exists) {
          return null;
        }
        const snapshot = await tx.get(choreRef);
        if (!snapshot.exists) {
          return { missing: "chore" };
        }
        const data = snapshot.data();
        const fromId = data.room?.id;
        const moving = roomId !== undefined && roomId !== fromId;
        // An appliance alone is looked up in the current room; an orphan has none (missing).
        const targetId = roomId ?? (applianceType ? fromId : undefined);
        const target = targetId
          ? await readRoom(tx, householdId, targetId)
          : null;
        // One read per room: two updates of one room document would leave a wrong count.
        const from =
          moving && fromId ? await readRoom(tx, householdId, fromId) : null;
        const located = placeOf({ target, roomId, applianceType, moving });
        if (located.missing) {
          return located;
        }
        const built = build({
          stored: {
            ...data,
            lastDoneAt: toDate(data.lastDoneAt),
            nextDueAt: toDate(data.nextDueAt),
          },
          timezone: householdSnapshot.get("timezone"),
        });
        if (built.fields) {
          return built;
        }
        const changes = { ...built.changes, ...located.place };
        // update throws on {}, for example on a resent identical recurrence.
        if (Object.keys(changes).length > 0) {
          tx.update(choreRef, changes);
        }
        if (moving) {
          tx.update(target.roomRef, { choreCount: target.chores.length + 1 });
          if (from) {
            tx.update(from.roomRef, { choreCount: from.chores.length - 1 });
          }
        }
        return { chore: toChoreRecord(choreId, { ...data, ...changes }) };
      });
    },
    // One transaction, reads first (DATA-5): the household (its time zone; a parallel time zone change
    // conflicts), the chore, the completion of that chore and day (ID `<choreId>--<day>`, R7); then the
    // completion, the chore's schedule and the month's minutes. `day` is the completion's day key.
    // `build({ chore, timezone })` returns { completion, changes }. Returns null (no household),
    // { missing: "chore" }, { conflict: "exists" } or { completion, chore }.
    async createCompletion({ householdId, choreId, day, build }) {
      const ref = household(householdId);
      const choreRef = ref.collection("chores").doc(choreId);
      const completionRef = ref
        .collection("completions")
        .doc(`${choreId}--${day}`);
      return getDb(projectId).runTransaction(async (tx) => {
        const householdSnapshot = await tx.get(ref);
        if (!householdSnapshot.exists) {
          return null;
        }
        const snapshot = await tx.get(choreRef);
        if (!snapshot.exists) {
          return { missing: "chore" };
        }
        if ((await tx.get(completionRef)).exists) {
          return { conflict: "exists" };
        }
        const data = snapshot.data();
        const { completion, changes } = build({
          chore: toStoredChore(choreId, data),
          timezone: householdSnapshot.get("timezone"),
        });
        tx.create(completionRef, completion);
        // update throws on {}: a completion for an earlier day only records (R6).
        if (Object.keys(changes).length > 0) {
          tx.update(choreRef, changes);
        }
        if (completion.minutes > 0) {
          // The month of `day`, a day key in the household's zone (R9); a map counter per member
          // (DATA-3). The uid passed ID_PATTERN in authenticate, so it is a safe field name.
          tx.set(
            ref.collection("stats").doc(day.slice(0, 7)),
            {
              minutes: {
                [completion.by.uid]: FieldValue.increment(completion.minutes),
              },
            },
            { merge: true },
          );
        }
        return {
          completion: toCompletionRecord(completionRef.id, completion),
          chore: toChoreRecord(choreId, { ...data, ...changes }),
        };
      });
    },
    // One transaction, every read before any write (DATA-5): the household (its time zone), the room,
    // then each chore and its completion of `day` in one getAll; then the completions, the schedules
    // and one stats write. A chore belongs to the room by its stored room.id, never by its ID prefix:
    // a moved chore keeps its ID (D72). A chore already completed on `day` is skipped, not refused.
    // `build({ chores, timezone })` returns [{ completion, changes }] aligned with `chores`.
    // Returns null (no household), { missing: "room" }, { invalid: [choreId] } or
    // { completions, chores, skipped }.
    async createRoomCompletions({ householdId, roomId, day, choreIds, build }) {
      const ref = household(householdId);
      const choreRefs = choreIds.map((id) => ref.collection("chores").doc(id));
      const completionRefs = choreIds.map((id) =>
        ref.collection("completions").doc(`${id}--${day}`),
      );
      return getDb(projectId).runTransaction(async (tx) => {
        const householdSnapshot = await tx.get(ref);
        if (!householdSnapshot.exists) {
          return null;
        }
        if (!(await tx.get(ref.collection("rooms").doc(roomId))).exists) {
          return { missing: "room" };
        }
        // getAll keeps the request order; the parser refused duplicate IDs, so the halves align.
        const snapshots = await tx.getAll(...choreRefs, ...completionRefs);
        const chores = snapshots.slice(0, choreIds.length);
        const today = snapshots.slice(choreIds.length);
        const foreign = chores.filter(
          (snapshot) => !snapshot.exists || snapshot.get("room.id") !== roomId,
        );
        if (foreign.length > 0) {
          return { invalid: foreign.map((snapshot) => snapshot.id) };
        }
        const skipped = choreIds.filter((id, index) => today[index].exists);
        const pending = chores.filter(
          (snapshot, index) => !today[index].exists,
        );
        const built = build({
          chores: pending.map((snapshot) =>
            toStoredChore(snapshot.id, snapshot.data()),
          ),
          timezone: householdSnapshot.get("timezone"),
        });
        built.forEach(({ completion, changes }, index) => {
          tx.create(
            ref.collection("completions").doc(`${completion.chore.id}--${day}`),
            completion,
          );
          // update throws on {}.
          if (Object.keys(changes).length > 0) {
            tx.update(pending[index].ref, changes);
          }
        });
        const sum = built.reduce(
          (total, { completion }) => total + completion.minutes,
          0,
        );
        // sum > 0 implies at least one completion, so built[0] exists. One write for the whole room;
        // a map key, as in createCompletion (DATA-3).
        if (sum > 0) {
          const { uid } = built[0].completion.by;
          tx.set(
            ref.collection("stats").doc(day.slice(0, 7)),
            { minutes: { [uid]: FieldValue.increment(sum) } },
            { merge: true },
          );
        }
        return {
          completions: built.map(({ completion }) =>
            toCompletionRecord(`${completion.chore.id}--${day}`, completion),
          ),
          chores: built.map(({ changes }, index) =>
            toChoreRecord(pending[index].id, {
              ...pending[index].data(),
              ...changes,
            }),
          ),
          skipped,
        };
      });
    },
    // One transaction, reads first (DATA-5): the household, the completion, the chore (only when the
    // completion applied schedule changes) and the stats of the month of the ID's day (only when it
    // has minutes); then the delete, the restore and the minutes. The chore gets `previous` back only
    // while it still holds every value in `applied`: a later completion, a PATCH or a time zone change
    // (D57) moves them, and then the schedule stays (R3). For a deleted chore (D61) only the record
    // and the minutes go (R6).
    // Returns null (no household), { missing: "completion" } or { deleted: true, photo }, where
    // `photo` tells whether the completion had a photo object for the route to remove (R8).
    async deleteCompletion({ householdId, choreId, completionId }) {
      const ref = household(householdId);
      const choreRef = ref.collection("chores").doc(choreId);
      const completionRef = ref.collection("completions").doc(completionId);
      // The ID is `<choreId>--<YYYY-MM-DD>`: its month, not doneAt's in the current zone.
      const statsRef = ref.collection("stats").doc(completionId.slice(-10, -3));
      return getDb(projectId).runTransaction(async (tx) => {
        if (!(await tx.get(ref)).exists) {
          return null;
        }
        const completion = await tx.get(completionRef);
        if (!completion.exists) {
          return { missing: "completion" };
        }
        // Seed and older completions have no `applied` and no `previous` (R5).
        const {
          applied = {},
          previous,
          minutes = 0,
          by,
          photo,
        } = completion.data();
        const keys = Object.keys(applied);
        const chore = keys.length > 0 ? await tx.get(choreRef) : null;
        // An anonymized completion (by.uid null, account delete) has no stats entry to correct.
        const stats = minutes > 0 && by?.uid ? await tx.get(statsRef) : null;
        // Restore only what this completion wrote (DATA-6), and only if nothing moved it since (R2, R3).
        // A missing chore is skipped: tx.update on a missing document throws (R6).
        const restore =
          chore?.exists &&
          keys.every((key) => sameInstant(chore.get(key), applied[key]));
        tx.delete(completionRef);
        if (restore) {
          tx.update(
            choreRef,
            Object.fromEntries(
              keys.map((key) => [key, previous?.[key] ?? null]),
            ),
          );
        }
        if (stats) {
          // Never below 0: the seed writes completions without stats (R4, R5). A map key, not a dot
          // path, as in createCompletion.
          const current = stats.get("minutes")?.[by.uid] ?? 0;
          tx.set(
            statsRef,
            { minutes: { [by.uid]: Math.max(0, current - minutes) } },
            { merge: true },
          );
        }
        return { deleted: true, photo: Boolean(photo) };
      });
    },
    // Sorted in memory: orderBy("nextDueAt") would drop chores that have no such field.
    async listChores(householdId) {
      const snapshot = await household(householdId).collection("chores").get();
      return snapshot.docs.map(toChore).sort(byNextDueAt);
    },
    // Completions with `from` <= doneAt < `to` (Dates). Both ranges are on doneAt, so the automatic
    // single-field index serves the query.
    async listCompletionsBetween(householdId, from, to) {
      const snapshot = await household(householdId)
        .collection("completions")
        .where("doneAt", ">=", from)
        .where("doneAt", "<", to)
        .get();
      return snapshot.docs.map((doc) => toCompletionRecord(doc.id, doc.data()));
    },
    // Newest first, ties by document ID, so equal doneAt values never repeat or skip across pages
    // (R1, R2). One document more than `limit` tells whether a next page exists. A filter on a copy
    // needs a composite index with doneAt (firestore.indexes.json, R7); the emulator does not enforce it.
    async listCompletions(householdId, { limit, after, filter }) {
      let query = household(householdId).collection("completions");
      if (filter) {
        query = query.where(FILTER_FIELDS[filter.name], "==", filter.value);
      }
      query = query
        .orderBy("doneAt", "desc")
        .orderBy(FieldPath.documentId(), "desc");
      if (after) {
        query = query.startAfter(after.doneAt, after.id);
      }
      const { docs } = await query.limit(limit + 1).get();
      return {
        completions: docs
          .slice(0, limit)
          .map((doc) => toCompletionRecord(doc.id, doc.data())),
        hasMore: docs.length > limit,
      };
    },
    // The member's own completions, newest first; served by the by.uid + doneAt composite index.
    async listMemberCompletions(householdId, uid) {
      const { docs } = await household(householdId)
        .collection("completions")
        .where("by.uid", "==", uid)
        .orderBy("doneAt", "desc")
        .get();
      return docs.map((doc) => toCompletionRecord(doc.id, doc.data()));
    },
    // Only the member's entry of each month's minutes map: a FieldPath mask, so other members'
    // minutes are never read (API-9); a month without the uid comes back empty and is dropped.
    // Months in document-ID order (YYYY-MM, oldest first); a stored 0 (after an undo) is kept.
    async listMemberMinutes(householdId, uid) {
      const { docs } = await household(householdId)
        .collection("stats")
        .select(new FieldPath("minutes", uid))
        .get();
      return docs
        .map((doc) => ({ month: doc.id, minutes: doc.data().minutes?.[uid] }))
        .filter(({ minutes }) => typeof minutes === "number");
    },
    // One completion; null when it does not exist.
    async getCompletion(householdId, completionId) {
      const snapshot = await household(householdId)
        .collection("completions")
        .doc(completionId)
        .get();
      return snapshot.exists
        ? toCompletionRecord(snapshot.id, snapshot.data())
        : null;
    },
    // Sets the completion's photo metadata ({ contentType, size, uploadedAt: Date }) or, given null,
    // removes it; one transaction (DATA-5). Returns { completion }, or { missing } with "completion"
    // or "photo" (null given and no photo stored).
    async setCompletionPhoto(householdId, completionId, photo) {
      const ref = household(householdId)
        .collection("completions")
        .doc(completionId);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        if (!snapshot.exists) {
          return { missing: "completion" };
        }
        if (!photo && !snapshot.get("photo")) {
          return { missing: "photo" };
        }
        // Never the path or the bucket: members' browsers read this document (firestore.rules).
        tx.update(ref, { photo: photo ?? FieldValue.delete() });
        const data = { ...snapshot.data(), photo: photo ?? undefined };
        return { completion: toCompletionRecord(ref.id, data) };
      });
    },
    // The household with all its subcollections, stats included; a missing one is not an error.
    async deleteHousehold(householdId) {
      await getDb(projectId).recursiveDelete(household(householdId));
    },
    // The member's completions keep their other fields with `by` anonymized, and their stats minutes
    // go (account delete). Not one transaction: each page is idempotent, so a retry continues.
    async anonymizeMember(householdId, uid) {
      const db = getDb(projectId);
      const ref = household(householdId);
      // Updated documents leave the query, so each page reads the next ones (by.uid index).
      const page = ref
        .collection("completions")
        .where("by.uid", "==", uid)
        .select()
        .limit(MAX_BATCH);
      let docs;
      do {
        ({ docs } = await page.get());
        if (docs.length > 0) {
          const batch = db.batch();
          docs.forEach((doc) =>
            batch.update(doc.ref, { by: { uid: null, name: null } }),
          );
          await batch.commit();
        }
      } while (docs.length === MAX_BATCH);
      // One document per month: far under MAX_BATCH. A FieldPath: a uid is never a dotted path.
      const minutes = new FieldPath("minutes", uid);
      const stats = (
        await ref.collection("stats").select(minutes).get()
      ).docs.filter((doc) => doc.get(minutes) !== undefined);
      if (stats.length > 0) {
        const batch = db.batch();
        stats.forEach((doc) =>
          batch.update(doc.ref, minutes, FieldValue.delete()),
        );
        await batch.commit();
      }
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

function toRoom(id, { name, type, appliances, choreCount }) {
  return {
    id,
    name,
    type,
    appliances: appliances ?? [],
    choreCount: choreCount ?? 0,
  };
}

// The chore's new `room` and `appliance` copies (DATA-3), from the target room read in the
// transaction: { place } with only the copies that change, or { missing }. A move without
// applianceType drops the appliance; whole maps, never dot paths.
function placeOf({ target, roomId, applianceType, moving }) {
  const place = {};
  if (roomId !== undefined) {
    if (!target) {
      return { missing: "roomId" };
    }
    place.room = { id: roomId, name: target.data.name };
    if (moving) {
      place.appliance = null;
    }
  }
  if (applianceType === null) {
    place.appliance = null;
  } else if (applianceType !== undefined) {
    const found = (target?.data.appliances ?? []).find(
      (item) => item.type === applianceType,
    );
    if (!found) {
      return { missing: "applianceType" };
    }
    place.appliance = { type: found.type, name: found.name };
  }
  return { place };
}

function toChore(snapshot) {
  return toChoreRecord(snapshot.id, snapshot.data());
}

// The stored chore as the completion builders take it: with its ID, dates as Date or null.
function toStoredChore(id, data) {
  return {
    id,
    ...data,
    lastDoneAt: toDate(data.lastDoneAt),
    nextDueAt: toDate(data.nextDueAt),
  };
}

// The chore as the API returns it; dates may be stored Timestamps or Dates just written.
function toChoreRecord(id, data) {
  return {
    id,
    ...data,
    lastDoneAt: toIso(data.lastDoneAt),
    nextDueAt: toIso(data.nextDueAt),
  };
}

// Explicit pick: `previous` and `applied` are kept for the undo and never leave the API (API-9).
// `photo` only when stored, so records without one keep their shape (R10).
function toCompletionRecord(
  id,
  { chore, room, by, status, doneAt, minutes, photo },
) {
  return {
    id,
    chore,
    room,
    by,
    status,
    doneAt: toIso(doneAt),
    minutes,
    ...(photo && {
      photo: {
        contentType: photo.contentType,
        size: photo.size,
        uploadedAt: toIso(photo.uploadedAt),
      },
    }),
  };
}

// Instants compared by value: Timestamps, or null for a never-set or missing field (R2).
const sameInstant = (a, b) =>
  (a?.toMillis() ?? null) === (b?.toMillis() ?? null);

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
