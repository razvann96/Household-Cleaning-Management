import { Router } from "express";
import { dayKey } from "../dates.js";
import { parsePatchMeBody, parsePutMeBody } from "../validation/users.js";

// The caller's own profile; authenticate runs before this router and sets req.user.
export function createMeRouter({
  userStore,
  householdStore,
  inviteStore,
  now,
}) {
  const router = Router();

  // A read only: the profile is created by PUT (API-2).
  router.get("/", async (req, res) => {
    const profile = await userStore.getProfile(req.user.uid);
    if (!profile) {
      return res.status(404).json({ error: "Profile not found" });
    }
    res.json(profile);
  });

  // Name and email come only from the verified token (SEC-2): only locale is read from the body,
  // and only when the profile is created.
  router.put("/", async (req, res) => {
    const { created, profile } = await userStore.upsertProfile({
      ...req.user,
      locale: parsePutMeBody(req.body),
    });
    if (created) {
      return res.status(201).location("/api/me").json(profile);
    }
    res.json(profile);
  });

  // Validation before any read (API-5), so an invalid body answers 400 even without a profile.
  router.patch("/", async (req, res) => {
    // The UTC day: a profile has no time zone of its own.
    const parsed = parsePatchMeBody(req.body, {
      today: dayKey(now(), "UTC"),
    });
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid profile", fields: parsed.fields });
    }
    const result = await userStore.updateProfile(req.user.uid, parsed.value);
    if (!result) {
      return res.status(404).json({ error: "Profile not found" });
    }
    if (result.notMember) {
      return res.status(403).json({ error: "Not a member of this household" });
    }
    res.json(result.profile);
  });

  // The caller's own data as one JSON download (GDPR Art. 20). The profile first: without it
  // nothing else is read (R4). Only the caller's records, through the stores' explicit picks (API-9).
  router.get("/export", async (req, res) => {
    const { uid } = req.user;
    const profile = await userStore.getProfile(uid);
    if (!profile) {
      return res.status(404).json({ error: "Profile not found" });
    }
    const [entries, invites] = await Promise.all([
      Promise.all(
        profile.householdIds.map((id) =>
          householdEntry(householdStore, id, uid),
        ),
      ),
      inviteStore.listInvitesByCreator(uid),
    ]);
    // householdIds order; skipped households are null.
    const households = entries.filter(Boolean).map((entry) => ({
      ...entry,
      invites: invites
        .filter((invite) => invite.householdId === entry.id)
        // Explicit pick: householdId was only for this grouping (API-9).
        .map(({ id, createdBy, createdAt, expiresAt }) => ({
          id,
          createdBy,
          createdAt,
          expiresAt,
        })),
    }));
    const exportedAt = now();
    res.set("Cache-Control", "no-store"); // personal data: no browser or proxy copy
    // No uid or e-mail in the file name.
    res.attachment(
      `household-cleaning-export-${dayKey(exportedAt, "UTC")}.json`,
    );
    res.json({ exportedAt: exportedAt.toISOString(), profile, households });
  });

  return router;
}

// One household's part of the export, or null when it is gone or no longer lists the caller (R5):
// the membership check comes first, so such a household is never read further.
// Explicit pick: the members map holds the other members' names (API-9). Chores are filtered in
// memory: listChores is bounded by MAX_CHORES (D28) and needs no new index.
async function householdEntry(householdStore, householdId, uid) {
  const found = await householdStore.getMemberHousehold(householdId, uid);
  if (!found?.isMember) {
    return null;
  }
  const { id, name, timezone, members } = found.household;
  const [chores, completions, minutes] = await Promise.all([
    householdStore.listChores(id),
    householdStore.listMemberCompletions(id, uid),
    householdStore.listMemberMinutes(id, uid),
  ]);
  return {
    id,
    name,
    timezone,
    role: members[uid].role,
    chores: chores.filter((chore) => chore.assignee === uid),
    completions,
    minutes,
  };
}
