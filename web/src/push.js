// The browser edge of the daily digest: the only module that touches the Push API; it calls the
// API through http.js (VUE-3). Endpoints and keys are capabilities: never logged or shown (SEC-10).
import { del, get, post } from "@/api/http.js";

const SIGN_OUT_WAIT_MS = 3000;

// null where push is not possible (R5): no Push API (iOS Safari outside the home-screen app), or
// no registered worker (development server). Never rejects.
export async function pushRegistration() {
  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return null;
  }
  try {
    return (await navigator.serviceWorker.getRegistration()) ?? null;
  } catch {
    return null;
  }
}

// The API's document ID: base64url SHA-256 of the endpoint, without padding (D163).
export async function subscriptionIdOf(endpoint) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(endpoint),
  );
  const binary = String.fromCharCode(...new Uint8Array(digest));
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

// Idempotent on the API: also heals a copy removed by the 410 cleanup (R6).
export async function saveSubscription(subscription) {
  const { endpoint, keys } = subscription.toJSON();
  return post("/me/push-subscriptions", { endpoint, keys });
}

// A Uint8Array works on every engine; a key string does not.
function keyBytes(base64url) {
  const base64 = base64url.replaceAll("-", "+").replaceAll("_", "/");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

// Permission first, as the first await of the tap: iOS asks only from a user gesture (R2).
// Resolves to { result, subscription }; result: on | denied | dismissed | unavailable | failed.
export async function enablePush() {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { result: permission === "denied" ? "denied" : "dismissed" };
  }
  let publicKey;
  try {
    ({ publicKey } = await get("/push/public-key"));
  } catch {
    return { result: "unavailable" };
  }
  let subscription;
  try {
    // ready, not getRegistration: subscribe needs an active worker; ready settles since one is registered.
    const { pushManager } = await navigator.serviceWorker.ready;
    subscription = await pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(publicKey),
    });
    await saveSubscription(subscription);
    return { result: "on", subscription };
  } catch {
    // Never a browser subscription without a server copy (R4).
    await subscription?.unsubscribe().catch(() => {});
    return { result: "failed" };
  }
}

// Server copy first: a failed DELETE rejects and keeps the subscription, so the switch stays on (R3, R4).
export async function disablePush(subscription) {
  const id = await subscriptionIdOf(subscription.endpoint);
  try {
    await del(`/me/push-subscriptions/${id}`);
  } catch (error) {
    if (error?.status !== 404) {
      throw error;
    }
  }
  await subscription.unsubscribe();
}

// Before the Firebase sign-out: the DELETE needs the token (SEC-3). getRegistration, never ready:
// sign-out must not wait for a worker that may never activate. Each step may fail alone; the DELETE
// waits 3 s at most. Never rejects (R11).
// This browser's subscription, or null (none, or no Push API). Never rejects.
async function thisDeviceSubscription() {
  const registration = await pushRegistration();
  return (
    (await registration?.pushManager.getSubscription().catch(() => null)) ??
    null
  );
}

export async function forgetThisDevice() {
  const subscription = await thisDeviceSubscription();
  if (!subscription) {
    return;
  }
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(resolve, SIGN_OUT_WAIT_MS);
  });
  const removal = subscriptionIdOf(subscription.endpoint).then((id) =>
    del(`/me/push-subscriptions/${id}`),
  );
  // A copy left behind is removed by the 410 cleanup.
  await Promise.race([removal.catch(() => {}), timeout]);
  clearTimeout(timer);
  await subscription.unsubscribe().catch(() => {});
}

// After the account delete: the API already deleted the server copies, and the token is gone, so
// only the browser subscription is removed. Never rejects.
export async function unsubscribeThisDevice() {
  const subscription = await thisDeviceSubscription();
  await subscription?.unsubscribe().catch(() => {});
}
