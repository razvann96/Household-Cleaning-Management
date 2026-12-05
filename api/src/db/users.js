import { FieldValue } from "firebase-admin/firestore";
import { getDb } from "./firestore.js";

const DEFAULT_LOCALE = "ro";

// Explicit pick: createdAt is internal and never leaves this module (API-9).
function toProfile(id, { displayName, email, locale, householdIds }) {
  return { id, displayName, email, locale, householdIds };
}

const userRef = (projectId, uid) =>
  getDb(projectId).collection("users").doc(uid);

// For transactions of other stores, so only this module knows the users collection (DATA-1).
// The profile data, or null when the user has none.
export async function readProfileInTransaction(tx, projectId, uid) {
  const snapshot = await tx.get(userRef(projectId, uid));
  return snapshot.exists ? snapshot.data() : null;
}

export function linkHouseholdInTransaction(tx, projectId, uid, householdId) {
  tx.update(userRef(projectId, uid), {
    householdIds: FieldValue.arrayUnion(householdId),
  });
}

// getDb runs inside each method, not here, so an app without a project ID still starts (D20).
export function createUserStore(projectId) {
  const user = (uid) => userRef(projectId, uid);
  return {
    async getProfile(uid) {
      const snapshot = await user(uid).get();
      return snapshot.exists ? toProfile(uid, snapshot.data()) : null;
    },
    // Read and write in one transaction, so two first sign-ins cannot both create (DATA-5).
    // Returns { created, profile }; name and email come from the verified token.
    async upsertProfile({ uid, email, name }) {
      const ref = user(uid);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        const fresh = { displayName: name, email }; // null, never undefined: Firestore rejects undefined
        if (snapshot.exists) {
          tx.update(ref, fresh);
          return {
            created: false,
            profile: toProfile(uid, { ...snapshot.data(), ...fresh }),
          };
        }
        const data = {
          ...fresh,
          locale: DEFAULT_LOCALE,
          householdIds: [],
          createdAt: FieldValue.serverTimestamp(),
        };
        tx.set(ref, data);
        return { created: true, profile: toProfile(uid, data) };
      });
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
