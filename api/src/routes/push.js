import { Router } from "express";
import {
  isSubscriptionId,
  parseSubscriptionBody,
  subscriptionId,
} from "../validation/push.js";

// The VAPID public key the browser subscribes with; null when push is not configured.
export function createPushRouter({ publicKey }) {
  const router = Router();

  // 503, not 404: the web app can tell "push is off" from a missing route.
  router.get("/public-key", (req, res) => {
    if (publicKey === null) {
      return res.status(503).json({ error: "Push not configured" });
    }
    res.json({ publicKey });
  });

  return router;
}

// The caller's own push subscriptions; authenticate runs before this router and sets req.user.
// Only the ID ever leaves the API: the endpoint and the keys are capabilities (SEC-10, API-9).
export function createPushSubscriptionsRouter({ userStore }) {
  const router = Router();

  // Validation before any read (API-5). Saving a known endpoint again updates its keys: 200.
  router.post("/", async (req, res) => {
    const parsed = parseSubscriptionBody(req.body);
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid push subscription", fields: parsed.fields });
    }
    const id = subscriptionId(parsed.value.endpoint);
    const { created } = await userStore.savePushSubscription(
      req.user.uid,
      id,
      parsed.value,
    );
    if (created) {
      return res
        .status(201)
        .location(`/api/me/push-subscriptions/${id}`)
        .json({ id });
    }
    res.json({ id });
  });

  // The uid comes only from the token (SEC-2): another user's ID is simply not found. A malformed
  // ID gets the same 404 body, so the two cannot be told apart.
  router.delete("/:id", async (req, res) => {
    const { id } = req.params;
    const deleted =
      isSubscriptionId(id) &&
      (await userStore.deletePushSubscription(req.user.uid, id));
    if (!deleted) {
      return res.status(404).json({ error: "Push subscription not found" });
    }
    res.status(204).end();
  });

  return router;
}
