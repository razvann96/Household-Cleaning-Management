---
task: daily-digest-ui
artifact: plan
version: 3               # +1 for every revision
scope_version: 1
answers_critique_round: 2   # the critique round this version answers; 0 for the first version
---

# Plan: Daily digest in the browser (Settings switch and service worker)

## Summary

A new Notifications section in Settings (`DigestSettings.vue`) holds a per-device switch, or a hint where push is not possible. A small browser-edge module `push.js` wraps the Push API and the three push routes; the auth store calls it before the Firebase sign-out. A classic script `public/push-sw.js`, imported by the generated Workbox worker, shows the digest and opens `/today` on tap. Split on 2026-12-10, the user's choice in answer to critique C1 (the split offered in the scope): the digest-time move and the quiet-hours fields (R7, R8) go to the follow-up `digest-quiet-hours-ui`; the digest time stays in the preferences form until then.

## Context

- `web/vite.config.js`: `generateSW`, `registerType: "prompt"`, no `clientsClaim`, no `devOptions` (D140); `workbox.importScripts` exists in the `generateSW` options (scope sources).
- `api/src/routes/push.js`: `GET /api/push/public-key` → `{ publicKey }` or 503; `POST /api/me/push-subscriptions` → 201/200 `{ id }`, 400 `fields`; `DELETE …/:id` → 204 or 404. ID = `createHash("sha256").update(endpoint).digest("base64url")` (D163).
- `api/src/digest/digest.js`: payload `{ title, body, url: "/today", tag: "daily-digest" }`.
- `web/src/views/SettingsView.vue` (259 lines, TD-member-settings-ui-F1): sections `preferences`, `app-section`, `system-status`; the new section goes after `preferences`, in its own component so the view barely grows (VUE-1).
- `web/src/stores/auth.js`: `signOut()` → `firebaseSignOut`; `signIn`'s failure path calls `signOut`; `AppNavigation.vue` shows a snackbar when it rejects.
- `web/src/api/http.js`: `get`, `post`, `del` (204 → `null`), `ApiError.status`.
- jsdom in Vitest has `crypto.subtle`, no `navigator.serviceWorker` and no `PushManager`. Built icons: `pwa-192x192.png` (`minimal-2023`).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/public/push-sw.js` | create | `push` and `notificationclick` listeners (R9, R10) |
| 2 | `web/vite.config.js` | modify | `workbox.importScripts: ["push-sw.js"]` |
| 3 | `web/src/push.js` | create | Push API edge: support check, ID, enable, disable, re-save, sign-out cleanup (R1–R6, R11) |
| 4 | `web/src/components/DigestSettings.vue` | create | the Notifications section: switch or hint, messages (R1–R6) |
| 5 | `web/src/views/SettingsView.vue` | modify | render `DigestSettings` after the preferences section |
| 6 | `web/src/stores/auth.js` | modify | `signOut` awaits `forgetThisDevice()` first (R11) |
| 7 | `web/src/i18n/locales/pages/{ro,en}.json` | modify | `pages.settings.notifications.*` (R12) |

## Steps

### Step 1. Worker script and config

Create `web/public/push-sw.js`, a classic script that reaches every worker global through `self` (browser globals of `eslint.config.js`). The payload URL is used only when same-origin (SEC-9 allow-list); a missing, foreign or malformed URL gives `/today`. On tap (R10, C2): a window already on the target is preferred, else the first window; it is focused, then `navigate` runs only when its URL differs. `navigate` rejects for a window this worker does not control (first visit, no `clientsClaim`): that window stays focused on its current page, and no second window opens. No window → `openWindow`. In `vite.config.js` add `importScripts: ["push-sw.js"]` to `workbox`, with a comment that the file is not bundled.

```javascript
// Classic script loaded by the generated worker (workbox.importScripts): not bundled, not unit-tested.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    // not JSON: show the defaults
  }
  const options = { body: data.body, tag: data.tag, icon: "/pwa-192x192.png", data: { url: data.url } };
  event.waitUntil(self.registration.showNotification(data.title ?? "Household Cleaning", options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openTarget(event.notification.data?.url ?? "/today"));
});

async function openTarget(path) {
  let url = new URL("/today", self.location.origin).href;
  try {
    const target = new URL(path, self.location.origin);
    if (target.origin === self.location.origin) {
      url = target.href; // never an open redirect
    }
  } catch {
    // malformed: keep /today
  }
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const open = windows.find((client) => client.url === url) ?? windows[0];
  if (!open) {
    await self.clients.openWindow(url);
    return;
  }
  await open.focus();
  if (open.url !== url) {
    await open.navigate(url).catch(() => {}); // uncontrolled window: stays on its page
  }
}
```

### Step 2. `push.js` (the only module that touches `PushManager`; calls the API through `http.js`, VUE-3)

Exports, each `async`:

- `pushRegistration()` → `null` without `serviceWorker`, `PushManager` or `Notification` (iOS Safari outside the home-screen app has no `PushManager`), when `navigator.serviceWorker.getRegistration()` is empty (development server) or when it throws; else that registration. Never rejects.
- `subscriptionIdOf(endpoint)` → base64url SHA-256, no padding (Web Crypto, no dependency).
- `saveSubscription(sub)` → `post("/me/push-subscriptions", { endpoint, keys })` from `sub.toJSON()` (R6). Endpoint and keys are capabilities: never logged or shown (SEC-10).
- `enablePush()` → `{ result, subscription }`, `result` one of `"on" | "denied" | "dismissed" | "unavailable" | "failed"`; never rejects. Called only when `pushRegistration()` was not `null`.
- `disablePush(sub)` → `DELETE /me/push-subscriptions/<id>` (an `ApiError` with status 404 counts as removed), then `sub.unsubscribe()`; any other failure rejects and leaves the subscription (R3, R4: the switch stays on).
- `forgetThisDevice()` → never rejects (R11).

```javascript
// Permission first, as the first await of the tap: iOS asks only from a user gesture (R2).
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
    const applicationServerKey = keyBytes(publicKey);
    subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
    await saveSubscription(subscription);
    return { result: "on", subscription };
  } catch {
    await subscription?.unsubscribe().catch(() => {}); // never a browser subscription without a server copy (R4)
    return { result: "failed" };
  }
}
```

```javascript
// Before the Firebase sign-out: the DELETE needs the token (SEC-3). getRegistration, never ready: sign-out
// must not wait for a worker that may never activate. Each step may fail alone; the DELETE waits 3 s at most.
export async function forgetThisDevice() {
  const registration = await pushRegistration();
  const sub = await registration?.pushManager.getSubscription().catch(() => null);
  if (!sub) {
    return;
  }
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(resolve, 3000);
  });
  const removal = subscriptionIdOf(sub.endpoint).then((id) => del(`/me/push-subscriptions/${id}`));
  await Promise.race([removal.catch(() => {}), timeout]); // a stale copy is removed by the 410 cleanup
  clearTimeout(timer);
  await sub.unsubscribe().catch(() => {});
}
```

`keyBytes(base64url)` (private): `-`→`+`, `_`→`/`, `atob`, `Uint8Array.from` (a `Uint8Array` works on every engine; a key string does not).

### Step 3. `DigestSettings.vue` (`<script setup>`, about 90 lines, VUE-1)

- State: `registration`, `subscription`, `checked`, `busy`, `message` (translation key or `null`).
- `onMounted`: `registration = await pushRegistration()`; `subscription = await registration?.pushManager.getSubscription()` (a rejection counts as none); when present, `saveSubscription` in a `try` → on failure `message = "…push.saveError"`, switch stays on (R1, R6); finally `checked = true`.
- Template: `h2` "Notifications"; until `checked` nothing; without `registration` a hint paragraph (R5); else a `v-switch` "Daily digest on this device", `:model-value="!!subscription"`, `:loading`/`:disabled="busy"`, `min-height="44"` (VUE-6), `@update:model-value="toggle"`; `message` in a `v-alert` with `role="alert"`.
- `toggle(on)`: `busy` guard; `message = null`; on → `enablePush()` stays the first await; `"on"` → `subscription = answer.subscription`; `denied`/`unavailable`/`failed` → their message (`dismissed` → none). Off → `disablePush(subscription)`, then `subscription = null`; a rejection → `push.removeError`, switch stays on. `busy = false` in `finally`.
- Placeholder: a `TODO(TD-daily-digest-ui-1)` comment above the closing tag of the section's template: the digest time and quiet hours fields come in `digest-quiet-hours-ui`.

### Step 4. `SettingsView.vue`

Import `DigestSettings` and add `<section class="mb-6" data-testid="notifications"><DigestSettings /></section>` after the preferences section. Nothing else changes.

### Step 5. `auth.js`

`signOut()` starts with `await forgetThisDevice();` (comment: before Firebase, the DELETE needs the token, SEC-3; it never rejects and waits 3 s at most, so the sign-out always follows). `signIn`'s failure path also runs it; harmless.

### Step 6. Locales

`pages.settings.notifications`: `title`, `deviceSwitch`, `unsupported` (hint: needs a browser with notifications or the installed app; on iPhone, add it to the home screen), `push.{denied,unavailable,failed,saveError,removeError}`. `push.denied` says how to allow notifications in the browser's site settings; `push.unavailable` is true for a 503 and a network error alike ("Notifications cannot be turned on right now. Try again later."). Romanian with diacritics.

## Interfaces and data

- UI: Settings gets a Notifications section (switch or hint, and a message). The preferences form is unchanged.
- API calls (existing routes): `GET /api/push/public-key`, `POST /api/me/push-subscriptions { endpoint, keys }`, `DELETE /api/me/push-subscriptions/:id`.
- Worker: `push` and `notificationclick` handlers in the existing worker. No data model change, no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/push.spec.js` | `subscriptionIdOf` equals `node:crypto` `createHash("sha256")…digest("base64url")` of an FCM endpoint | R3 | new |
| T2 | same | `enablePush` with permission granted: `subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array })`, `POST` with `{ endpoint, keys }`, `{ result: "on", subscription }` | R2 | new |
| T3 | same | a failed `POST` unsubscribes and gives `"failed"`; a 503 key gives `"unavailable"` without `subscribe`; `denied` never fetches the key | R4 | new |
| T4 | same | `disablePush` sends `DELETE` with the hashed ID, then unsubscribes; a 404 also unsubscribes | R3 | new |
| T5 | same | `forgetThisDevice` with a rejected `DELETE` still unsubscribes and resolves | R11 | new |
| T6 | `web/src/components/__tests__/DigestSettings.spec.js` (`@/push.js` mocked) | subscribed → switch on and `saveSubscription` called; a failed re-save shows the message, switch on | R1, R6 | new |
| T7 | same | switch on → `enablePush`; `"denied"` → switch off and the denied text; no registration → hint, no switch | R2, R4, R5 | new |
| T8 | `web/src/stores/__tests__/auth.spec.js` | `signOut` calls `forgetThisDevice` before `firebaseSignOut` | R11 | new |

Existing: `web/src/views/__tests__/SettingsView.spec.js` must pass unchanged (jsdom has no `serviceWorker`, so the section shows the hint). R12: `web/src/i18n/__tests__/locales.spec.js` checks that both languages have the same keys.

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint`; `npm --prefix web run build` (expected: `dist/sw.js` contains `importScripts("push-sw.js")`, `dist/push-sw.js` exists).

Manual (task-testing, R9, R10): `api/.env` with `VAPID_*` and `DIGEST_SCHEDULER=on`, digest time (preferences form) one minute ahead; `npm --prefix web run build && npm --prefix web run preview`; in Chromium turn the switch on, wait for the notification (title, body, icon), tap it with the app open after a reload (focused, on `/today`) and closed (new window on `/today`); sign out and check the subscription document is gone in the emulator UI.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| TD-daily-digest-ui-1: no quiet-hours fields; the digest time stays in the preferences form (`TODO` in `DigestSettings.vue`). Scope R7, R8 | scope split on 2026-12-10, the user's choice (critique round 2, C1: about 390 lines whole) | follow-up `digest-quiet-hours-ui`: digest time and quiet hours in the Notifications section, `pickPreferences` keeps `quietHours`, the preferences form drops the digest time |

## Size

- Production code, formatted: about 225 changed lines: `push-sw.js` ~40, `vite.config.js` ~2, `push.js` ~85, `DigestSettings.vue` ~90 (script ~50, template ~40), `SettingsView.vue` ~4, `auth.js` ~3.
- 6 code files plus the locale pair (~12 lines each, not counted); no new runtime dependency.
- Increment budget: fits, with about 75 lines of margin for formatting.

## Risks

- A worker error stops app updates: the script is small, guarded (`try` around `json()` and the URL, `catch` on `navigate`), checked by `npm run build` and by hand on `vite preview`.
- Safari gesture rules: `requestPermission` is the first await of the tap; the key is fetched after permission (allowed once granted).
- Tap with only an uncontrolled window open (first visit, before a reload): the window is focused but stays on its page; known limitation for `dev-log.md` (C2).
- `disablePush`: a successful `DELETE` followed by a failed `unsubscribe` leaves a browser subscription without a server copy; the switch shows on, and the next Settings visit saves it again (R6), so the state is truthful.
- First visit straight to Settings: `getRegistration()` may run before `useRegisterSW` registers, showing the R5 hint once; a reload shows the switch. Accepted (rare: the app is installed from an earlier visit).
- `forgetThisDevice` timeout: a `DELETE` slower than 3 s may still complete after the Firebase sign-out (then 401) and leave the server copy; the 410 cleanup removes it later.

## Changes since the previous version

- C1: the user chose the split (2026-12-10). R7, R8 leave the task as TD-daily-digest-ui-1 (follow-up `digest-quiet-hours-ui`); `memberPreferences.js`, `household.js` and the preferences-form changes are dropped, with old T6, T7, T10, T12, T13. About 225 lines in 6 code files.
- C2: the tap no longer opens a second window: `navigate` only when the URL differs, its rejection caught; the uncontrolled-window case is stated in Risks.
- Suggestions taken: `data?.url ?? "/today"`; snippets with braces (JS-10); the 3 s timer cleared after the race.
