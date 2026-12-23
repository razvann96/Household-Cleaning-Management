import { FieldValue } from "firebase-admin/firestore";
import { getAuthClient, getDb } from "./firestore.js";
import { refreshMemberNameInTransaction } from "./households.js";

const DEFAULT_LOCALE = "ro";
// Devices per member; an 11th replaces the oldest.
const MAX_PUSH_SUBSCRIPTIONS = 10;

const createdMillis = (doc) => doc.get("createdAt")?.toMillis() ?? 0;

// Fields where null deletes the stored value.
const CLEARABLE = ["away", "quietHours"];

const pickAway = ({ from, to }) => ({ from, to });
const pickQuietHours = ({ from, to }) => ({ from, to });
const pickTheme = ({ palette, mode }) => ({ palette, mode });

// Explicit pick: createdAt is internal and never leaves this module (API-9). timeBudget, digestTime,
// away, quietHours, theme and currentHouseholdId are optional and left out when unset.
function toProfile(
  id,
  {
    displayName,
    email,
    locale,
    householdIds,
    timeBudget,
    digestTime,
    away,
    quietHours,
    theme,
    currentHouseholdId,
  },
) {
  // The current household (R4): the stored choice while the profile still lists it, else the
  // newest (D83). Absent without households. The digest and GET /me share this one rule.
  const current = householdIds?.includes(currentHouseholdId)
    ? currentHouseholdId
    : householdIds?.at(-1);
  return {
    id,
    displayName,
    email,
    locale,
    householdIds,
    ...(timeBudget && { timeBudget }),
    ...(digestTime && { digestTime }),
    ...(away && { away: pickAway(away) }),
    ...(quietHours && { quietHours: pickQuietHours(quietHours) }),
    ...(theme && { theme: pickTheme(theme) }),
    ...(current && { currentHouseholdId: current }),
  };
}

const userRef = (projectId, uid) =>
  getDb(projectId).collection("users").doc(uid);

// For transactions of other stores, so only this module knows the users collection (DATA-1).
// The profile data, or null when the user has none.
export async function readProfileInTransaction(tx, projectId, uid) {
  const snapshot = await tx.get(userRef(projectId, uid));
  return snapshot.exists ? snapshot.data() : null;
}

// A linked household becomes the current one (R6, R10).
export function linkHouseholdInTransaction(tx, projectId, uid, householdId) {
  tx.update(userRef(projectId, uid), {
    householdIds: FieldValue.arrayUnion(householdId),
    currentHouseholdId: householdId,
  });
}

// The counterpart of the link. Only for an existing profile: an update of a missing document fails
// the whole transaction. Without a stored current household, toProfile picks the newest (R5).
export function unlinkHouseholdInTransaction(
  tx,
  projectId,
  uid,
  householdId,
  wasCurrent,
) {
  tx.update(userRef(projectId, uid), {
    householdIds: FieldValue.arrayRemove(householdId),
    ...(wasCurrent && { currentHouseholdId: FieldValue.delete() }),
  });
}

// getDb runs inside each method, not here, so an app without a project ID still starts (D20).
export function createUserStore(projectId) {
  const user = (uid) => userRef(projectId, uid);
  const subscriptions = (uid) => user(uid).collection("pushSubscriptions");
  return {
    async getProfile(uid) {
      const snapshot = await user(uid).get();
      return snapshot.exists ? toProfile(uid, snapshot.data()) : null;
    },
    // Read and write in one transaction, so two first sign-ins cannot both create (DATA-5).
    // Returns { created, profile }; name and email come from the verified token. locale is used only
    // for a new profile: an existing one keeps its language. Also refreshes the member name copied
    // into each household of an existing profile (DATA-8).
    async upsertProfile({ uid, email, name, locale }) {
      const ref = user(uid);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        const fresh = { displayName: name, email }; // null, never undefined: Firestore rejects undefined
        if (snapshot.exists) {
          // The join rule (routes/invites.js): the token's name, else its e-mail (R2). Every read of
          // the transaction comes before its first write.
          await refreshMemberNameInTransaction(
            tx,
            projectId,
            uid,
            snapshot.get("householdIds") ?? [],
            name ?? email,
          );
          tx.update(ref, fresh);
          return {
            created: false,
            profile: toProfile(uid, { ...snapshot.data(), ...fresh }),
          };
        }
        const data = {
          ...fresh,
          locale: locale ?? DEFAULT_LOCALE,
          householdIds: [],
          createdAt: FieldValue.serverTimestamp(),
        };
        tx.set(ref, data);
        return { created: true, profile: toProfile(uid, data) };
      });
    },
    // Only the given fields, in one transaction (DATA-5, DATA-6); a map value replaces the stored map,
    // and away: null or quietHours: null deletes the field. Returns { profile }; null when the user has
    // none, and { notMember: true } for a currentHouseholdId the profile does not list, both with
    // nothing written.
    async updateProfile(uid, changes) {
      const ref = user(uid);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        if (!snapshot.exists) {
          return null;
        }
        const { currentHouseholdId } = changes;
        // Only a household of the profile; a stale membership is filtered where households are read (R2).
        if (
          currentHouseholdId !== undefined &&
          !(snapshot.get("householdIds") ?? []).includes(currentHouseholdId)
        ) {
          return { notMember: true };
        }
        const writes = Object.fromEntries(
          Object.entries(changes).map(([key, value]) => [
            key,
            value === null && CLEARABLE.includes(key)
              ? FieldValue.delete()
              : value,
          ]),
        );
        tx.update(ref, writes);
        // null is dropped by the pick in toProfile.
        return { profile: toProfile(uid, { ...snapshot.data(), ...changes }) };
      });
    },
    // { [uid]: { from, to } } for the given users that have an away period; only the periods, never
    // the names or e-mails of other members (API-9). Missing profiles are skipped.
    async getAwayPeriods(uids) {
      // getAll needs at least one reference.
      if (uids.length === 0) {
        return {};
      }
      const snapshots = await getDb(projectId).getAll(...uids.map(user));
      return Object.fromEntries(
        snapshots
          .filter((snapshot) => snapshot.exists && snapshot.data().away)
          .map((snapshot) => [snapshot.id, pickAway(snapshot.data().away)]),
      );
    },
    // Every user with a stored push subscription, for the daily digest only:
    // [{ uid, profile, lastDigestDay, subscriptions: [{ id, endpoint, keys }] }]. Users without a
    // profile are skipped. lastDigestDay stays out of the profile (API-9).
    // TODO(TD-daily-digest-2): every run reads all subscriptions and their users; deploy sizes it.
    async listPushTargets() {
      const db = getDb(projectId);
      const result = await db.collectionGroup("pushSubscriptions").get();
      // getAll needs at least one reference.
      if (result.empty) {
        return [];
      }
      const byUser = new Map();
      for (const doc of result.docs) {
        const uid = doc.ref.parent.parent.id;
        const { endpoint, keys } = doc.data();
        byUser.set(uid, [
          ...(byUser.get(uid) ?? []),
          { id: doc.id, endpoint, keys },
        ]);
      }
      const snapshots = await db.getAll(...[...byUser.keys()].map(user));
      return snapshots
        .filter((snapshot) => snapshot.exists)
        .map((snapshot) => ({
          uid: snapshot.id,
          profile: toProfile(snapshot.id, snapshot.data()),
          lastDigestDay: snapshot.get("lastDigestDay") ?? null,
          subscriptions: byUser.get(snapshot.id),
        }));
    },
    // Read the target and the member's devices, then write, in one transaction (DATA-5): two saves
    // cannot both pass the limit. A known endpoint keeps its createdAt; the oldest go first, and a
    // document without createdAt counts as the oldest. Returns { created }.
    async savePushSubscription(uid, id, { endpoint, keys }) {
      const ref = subscriptions(uid).doc(id);
      return getDb(projectId).runTransaction(async (tx) => {
        const [target, all] = await Promise.all([
          tx.get(ref),
          tx.get(subscriptions(uid)),
        ]);
        if (target.exists) {
          tx.update(ref, { keys });
          return { created: false };
        }
        const byAge = all.docs.toSorted(
          (a, b) => createdMillis(a) - createdMillis(b),
        );
        const excess = byAge.length - (MAX_PUSH_SUBSCRIPTIONS - 1);
        for (const doc of byAge.slice(0, Math.max(0, excess))) {
          tx.delete(doc.ref);
        }
        tx.set(ref, {
          endpoint,
          keys,
          createdAt: FieldValue.serverTimestamp(),
        });
        return { created: true };
      });
    },
    // true when it deleted the caller's subscription, false when there was none. The digest ignores
    // the result; the route answers 404 on false.
    async deletePushSubscription(uid, id) {
      const ref = subscriptions(uid).doc(id);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        if (!snapshot.exists) {
          return false;
        }
        tx.delete(ref);
        return true;
      });
    },
    // Check and write in one transaction, so two runs or two instances cannot both send the day's
    // digest (DATA-5). true when it wrote; false when the day was already claimed or there is no profile.
    async claimDigestDay(uid, day) {
      const ref = user(uid);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        if (!snapshot.exists || snapshot.get("lastDigestDay") === day) {
          return false;
        }
        tx.update(ref, { lastDigestDay: day });
        return true;
      });
    },
    // The profile with its pushSubscriptions (account delete); a missing profile is not an error.
    async deleteProfile(uid) {
      await getDb(projectId).recursiveDelete(user(uid));
    },
    // After the profile: without an Auth user the caller can no longer retry. A missing user is not
    // an error.
    async deleteAuthUser(uid) {
      try {
        await getAuthClient(projectId).deleteUser(uid);
      } catch (error) {
        if (error.code !== "auth/user-not-found") {
          throw error;
        }
      }
    },
    // A full overwrite, so the demo seed is idempotent.
    async saveProfile(uid, { displayName, email, householdIds }) {
      await user(uid).set({
        displayName,
        email,
        locale: DEFAULT_LOCALE,
        householdIds,
        createdAt: FieldValue.serverTimestamp(),
      });
    },
  };
}
