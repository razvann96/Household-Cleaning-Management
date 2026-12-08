import { Router } from "express";
import { MAX_MEMBERS } from "../db/households.js";
import { TOKEN_PATTERN, hashToken } from "../invites.js";
import { CONFLICTS } from "./households.js";

const NOT_FOUND = "Invite not found";
const EXPIRED = "This invite has expired";
const INVITE_CONFLICTS = {
  profile: CONFLICTS.profile,
  limit: `A household has at most ${MAX_MEMBERS} members`,
};

// Any signed-in user previews and accepts a link: membership comes from the token, not the path.
// authenticate runs before this router, so every route answers 401 first.
export function createInvitesRouter({ inviteStore, now }) {
  const router = Router();

  // A malformed token answers 404 before any read (R8, SEC-9).
  router.param("token", (req, res, next, token) => {
    if (!TOKEN_PATTERN.test(token)) {
      return res.status(404).json({ error: NOT_FOUND });
    }
    next();
  });

  router.get("/:token", async (req, res) => {
    const result = await inviteStore.previewInvite({
      tokenHash: hashToken(req.params.token),
      uid: req.user.uid,
      now: now(),
    });
    if (!result) {
      return res.status(404).json({ error: NOT_FOUND });
    }
    if (result.expired) {
      return res.status(410).json({ error: EXPIRED });
    }
    res.json(result.preview);
  });

  // No body is read; the member's name comes from the verified token, as for the owner (D54).
  router.post("/:token/accept", async (req, res) => {
    const { uid, name, email } = req.user;
    const result = await inviteStore.acceptInvite({
      tokenHash: hashToken(req.params.token),
      uid,
      name: name ?? email,
      now: now(),
    });
    if (!result) {
      return res.status(404).json({ error: NOT_FOUND });
    }
    if (result.expired) {
      return res.status(410).json({ error: EXPIRED });
    }
    if (result.conflict) {
      return res.status(409).json({ error: INVITE_CONFLICTS[result.conflict] });
    }
    res.json({ householdId: result.householdId });
  });

  return router;
}
