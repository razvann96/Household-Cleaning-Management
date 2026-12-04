import { Router } from "express";

export function createHealthRouter({ checkDatabase, readyTimeoutMs }) {
  const router = Router();

  // Liveness only: no database access, so the check stays cheap and always answers.
  router.get("/", (req, res) => {
    res.json({ status: "ok", uptimeSeconds: Math.floor(process.uptime()) });
  });

  // Answered here, because the error handler turns every 5xx into 500.
  router.get("/ready", async (req, res) => {
    try {
      // Inside the try, so a check that throws synchronously also gives 503.
      await withTimeout(checkDatabase(), readyTimeoutMs);
      res.json({ status: "ready" });
    } catch (error) {
      console.error("Readiness check failed:", error); // the cause stays on the server
      res.status(503).json({ error: "Database unavailable" });
    }
  });

  return router;
}

function withTimeout(promise, milliseconds) {
  let timer;
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error(`timed out after ${milliseconds} ms`)),
      milliseconds,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
