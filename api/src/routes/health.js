import { Router } from "express";

export const healthRouter = Router();

// Liveness only: no database access, so the check stays cheap and always answers.
healthRouter.get("/", (req, res) => {
  res.json({ status: "ok", uptimeSeconds: Math.floor(process.uptime()) });
});
