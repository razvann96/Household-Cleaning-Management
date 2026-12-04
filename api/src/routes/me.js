import { Router } from "express";

// The caller's own profile; authenticate runs before this router and sets req.user.
export function createMeRouter({ userStore }) {
  const router = Router();

  // A read only: the profile is created by PUT (API-2).
  router.get("/", async (req, res) => {
    const profile = await userStore.getProfile(req.user.uid);
    if (!profile) {
      return res.status(404).json({ error: "Profile not found" });
    }
    res.json(profile);
  });

  // The body is ignored: name and email come only from the verified token (SEC-2).
  router.put("/", async (req, res) => {
    const { created, profile } = await userStore.upsertProfile(req.user);
    if (created) {
      return res.status(201).location("/api/me").json(profile);
    }
    res.json(profile);
  });

  return router;
}
