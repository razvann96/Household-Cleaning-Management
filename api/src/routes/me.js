import { Router } from "express";
import { dayKey } from "../dates.js";
import { parsePatchMeBody, parsePutMeBody } from "../validation/users.js";

// The caller's own profile; authenticate runs before this router and sets req.user.
export function createMeRouter({ userStore, now }) {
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
    const profile = await userStore.updateProfile(req.user.uid, parsed.value);
    if (!profile) {
      return res.status(404).json({ error: "Profile not found" });
    }
    res.json(profile);
  });

  return router;
}
