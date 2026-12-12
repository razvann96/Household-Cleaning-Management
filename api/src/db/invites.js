import { DAY_MS } from "../dates.js";
import { INVITE_DAYS } from "../invites.js";
import { getDb } from "./firestore.js";
import {
  MAX_BATCH,
  MAX_MEMBERS,
  addMemberInTransaction,
  readHousehold,
  readHouseholdInTransaction,
} from "./households.js";
import {
  linkHouseholdInTransaction,
  readProfileInTransaction,
} from "./users.js";

// Active invites per household: bounds the owner's list and the links in circulation.
export const MAX_INVITES = 10;

// A stored Timestamp or a Date about to be written.
const toIso = (value) => (value.toDate?.() ?? value).toISOString();
const isActive = (expiresAt, now) => expiresAt.toMillis() > now.getTime();

// Explicit pick: householdId is the path and tokenHash a secret; neither leaves this module (API-9).
function toInvite(id, { createdBy, createdAt, expiresAt }) {
  return {
    id,
    createdBy,
    createdAt: toIso(createdAt),
    expiresAt: toIso(expiresAt),
  };
}

// getDb runs inside each method, not here, so an app without a project ID still starts (D20).
export function createInviteStore(projectId) {
  const invites = () => getDb(projectId).collection("invites");
  // Single equalities on a top-level collection: the automatic single-field indexes serve them.
  const ofHousehold = (householdId) =>
    invites().where("householdId", "==", householdId);
  const byHash = (tokenHash) =>
    invites().where("tokenHash", "==", tokenHash).limit(1);

  return {
    // The cap check and the write in one transaction (DATA-5); expired invites do not count.
    // Returns { conflict: "limit" } or { invite }.
    async createInvite({ householdId, createdBy, tokenHash, now }) {
      const ref = invites().doc(); // an auto-ID, never the hash (R4)
      return getDb(projectId).runTransaction(async (tx) => {
        const stored = await tx.get(
          ofHousehold(householdId).select("expiresAt"),
        );
        const active = stored.docs.filter((doc) =>
          isActive(doc.get("expiresAt"), now),
        );
        if (active.length >= MAX_INVITES) {
          return { conflict: "limit" };
        }
        const data = {
          householdId,
          tokenHash,
          createdBy,
          createdAt: now,
          expiresAt: new Date(now.getTime() + INVITE_DAYS * DAY_MS),
        };
        tx.create(ref, data);
        return { invite: toInvite(ref.id, data) };
      });
    },
    // The active invites, newest first; expired ones stay stored and are filtered here.
    async listInvites(householdId, now) {
      const snapshot = await ofHousehold(householdId).get();
      return snapshot.docs
        .filter((doc) => isActive(doc.get("expiresAt"), now))
        .sort(
          (a, b) =>
            b.get("createdAt").toMillis() - a.get("createdAt").toMillis(),
        )
        .map((doc) => toInvite(doc.id, doc.data()));
    },
    // Every invite the user created, expired ones included (they are the user's data), newest first.
    // One equality on a map field: served by the automatic single-field index. householdId only
    // for grouping by the caller; tokenHash never leaves this module.
    async listInvitesByCreator(uid) {
      const { docs } = await invites().where("createdBy.uid", "==", uid).get();
      return docs
        .sort(
          (a, b) =>
            b.get("createdAt").toMillis() - a.get("createdAt").toMillis(),
        )
        .map((doc) => ({
          householdId: doc.get("householdId"),
          ...toInvite(doc.id, doc.data()),
        }));
    },
    // Every invite the user created, in any household (account delete). Deleted documents leave the
    // query, so each page reads the next ones; a retry continues.
    async deleteInvitesByCreator(uid) {
      const page = invites()
        .where("createdBy.uid", "==", uid)
        .select()
        .limit(MAX_BATCH);
      let docs;
      do {
        ({ docs } = await page.get());
        if (docs.length > 0) {
          const batch = getDb(projectId).batch();
          docs.forEach((doc) => batch.delete(doc.ref));
          await batch.commit();
        }
      } while (docs.length === MAX_BATCH);
    },
    // null when the invite does not exist or belongs to another household.
    async deleteInvite(householdId, inviteId) {
      const ref = invites().doc(inviteId);
      return getDb(projectId).runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        if (!snapshot.exists || snapshot.get("householdId") !== householdId) {
          return null;
        }
        tx.delete(ref);
        return { deleted: true };
      });
    },
    // Two plain reads: a preview changes nothing, so it needs no consistency.
    // Returns null (unknown, revoked, or the household is gone), { expired: true } or { preview }.
    async previewInvite({ tokenHash, uid, now }) {
      const [invite] = (await byHash(tokenHash).get()).docs;
      if (!invite) {
        return null;
      }
      if (!isActive(invite.get("expiresAt"), now)) {
        return { expired: true };
      }
      const household = await readHousehold(
        projectId,
        invite.get("householdId"),
      );
      if (!household) {
        return null;
      }
      return {
        preview: {
          householdName: household.name,
          invitedBy: invite.get("createdBy").name,
          expiresAt: toIso(invite.get("expiresAt")),
          alreadyMember: household.memberIds.includes(uid),
        },
      };
    },
    // Every read before any write (DATA-5). The membership check comes before the profile and cap
    // checks, so a member of a full household still gets 200 (R10). The invite stays usable until it
    // expires or is revoked (R12). Two accepts that both pass the cap conflict on the household
    // document, and Firestore retries one of them, so the cap holds.
    // Returns null, { expired: true }, { conflict: "profile" | "limit" } or { householdId }.
    async acceptInvite({ tokenHash, uid, name, now }) {
      return getDb(projectId).runTransaction(async (tx) => {
        const [invite] = (await tx.get(byHash(tokenHash))).docs;
        if (!invite) {
          return null; // unknown or revoked
        }
        if (!isActive(invite.get("expiresAt"), now)) {
          return { expired: true };
        }
        const householdId = invite.get("householdId");
        const household = await readHouseholdInTransaction(
          tx,
          projectId,
          householdId,
        );
        if (!household) {
          return null; // the household is gone
        }
        if (household.memberIds.includes(uid)) {
          return { householdId }; // R10: no write
        }
        const profile = await readProfileInTransaction(tx, projectId, uid);
        if (!profile) {
          return { conflict: "profile" };
        }
        if (household.memberIds.length >= MAX_MEMBERS) {
          return { conflict: "limit" };
        }
        addMemberInTransaction(tx, projectId, householdId, uid, {
          name,
          role: "member",
        });
        linkHouseholdInTransaction(tx, projectId, uid, householdId);
        return { householdId };
      });
    },
  };
}
