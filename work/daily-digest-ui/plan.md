---
task: daily-digest-ui
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Daily digest in the browser (Settings and service worker)

## Summary

A new Notifications section in Settings (`DigestSettings.vue`) holds a per-device switch, the digest time (moved out of the preferences form) and quiet hours. A small browser-edge module `push.js` wraps the Push API and the three push routes; the auth store calls it before the Firebase sign-out. A classic script `public/push-sw.js`, imported by the generated Workbox worker, shows the digest and opens `/today` on tap. The digest form logic stays in `memberPreferences.js`, next to the code it reuses.

## Context

- `web/vite.config.js`: `generateSW`, `registerType: "prompt"`, no `devOptions` (D140); `workbox.importScripts` exists in the `generateSW` options (scope sources).
- `api/src/routes/push.js`: `GET /api/push/public-key` → `{ publicKey }` or 503; `POST /api/me/push-subscriptions` → 201/200 `{ id }`, 400 `fields`; `DELETE …/:id` → 204 or 404. ID = `createHash("sha256").update(endpoint).digest("base64url")` (D163).
- `api/src/validation/users.js`: `quietHours` is `{ from, to }` (both `HH:MM`, different) or `null`; `PATCH /api/me` accepts any non-empty subset and answers the profile with `quietHours` when set.
- `api/src/digest/digest.js`: payload `{ title, body, url: "/today", tag: "daily-digest" }`.
- `web/src/memberPreferences.js`: `DIGEST_TIME`, `DEFAULT_DIGEST_TIME`, `ERROR` (keys under `pages.settings.preferences.errors`) and the digest-time paths of `toForm`, `checkForm`, `toBody`, `apiFieldErrors`; reused, not copied.
- `web/src/views/SettingsView.vue` (259 lines, TD-member-settings-ui-F1): the digest-time field and `save()`, the pattern `DigestSettings` follows.
- `web/src/stores/household.js`: `pickPreferences` drops unknown keys, so `quietHours` must be added; `updateProfile` returns the new `profile`.
- `web/src/stores/auth.js`: `signOut()` → `firebaseSignOut`; `AppNavigation.vue` shows a snackbar when it rejects.
- `web/src/api/http.js`: `get`, `post`, `del` (204 → `null`), `ApiError.status`.
- jsdom in Vitest has `crypto.subtle`, no `navigator.serviceWorker` and no `PushManager`. Built icons: `pwa-192x192.png` (`minimal-2023`).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/public/push-sw.js` | create | `push` and `notificationclick` listeners (R9, R10) |
| 2 | `web/vite.config.js` | modify | `workbox.importScripts: ["push-sw.js"]` |
| 3 | `web/src/push.js` | create | Push API edge: support check, ID, enable, disable, re-save, sign-out cleanup (R1–R6, R11) |
| 4 | `web/src/memberPreferences.js` | modify | digest time leaves the preferences form; `toDigestForm`, `checkDigestForm`, `toDigestBody`, `apiDigestErrors` added (R7, R8) |
| 5 | `web/src/components/DigestSettings.vue` | create | the Notifications section: switch or hint, digest time, quiet hours, Save |
| 6 | `web/src/views/SettingsView.vue` | modify | drop the digest-time field; render `DigestSettings` when the profile is loaded |
| 7 | `web/src/stores/household.js` | modify | `pickPreferences` keeps `quietHours` |
| 8 | `web/src/stores/auth.js` | modify | `signOut` awaits `forgetThisDevice()` first (R11) |
| 9 | `web/src/i18n/locales/pages/{ro,en}.json` | modify | `pages.settings.notifications.*`, three quiet-hours errors, preferences title "My time" (R12) |

## Steps

### Step 1. Worker script and config

Create `web/public/push-sw.js`, a classic script that reaches every worker global through `self` (browser globals of `eslint.config.js`). The payload URL is resolved inside the `try` and used only when same-origin (SEC-9 allow-list); anything else, or a malformed URL, falls back to `/today`. `includeUncontrolled: true` also finds the first-load window; if `focus`/`navigate` rejects (no window, an engine without `WindowClient.navigate`), `openWindow` runs (R10). In `vite.config.js` add `importScripts: ["push-sw.js"]` to `workbox`, with a comment that the file is not bundled.

```javascript
// Classic script loaded by the generated worker (workbox.importScripts): not bundled, not unit-tested.
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data?.json() ?? {}; } catch { /* not JSON: show the defaults */ }
  event.waitUntil(self.registration.showNotification(data.title ?? "Household Cleaning", {
    body: data.body, tag: data.tag, icon: "/pwa-192x192.png", data: { url: data.url },
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    let url = new URL("/today", self.location.origin).href;
    try {
      const target = new URL(event.notification.data?.url, self.location.origin);
      if (target.origin === self.location.origin) url = target.href; // never an open redirect
      const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      await open.focus(); // throws on undefined too
      await open.navigate(url);
    } catch {
      await self.clients.openWindow(url);
    }
  })());
});
```

A malformed URL throws before `matchAll`, so `openWindow("/today")` runs. A `navigate` rejection on a focused uncontrolled window opens a second window; accepted (rare, and the page shows `/today`).

### Step 2. `push.js` (the only module that touches `PushManager`; calls the API through `http.js`, VUE-3)

Exports, each `async`:

- `pushRegistration()` → `null` without `serviceWorker`, `PushManager` or `Notification` (iOS Safari outside the home-screen app has no `PushManager`), when `navigator.serviceWorker.getRegistration()` is empty (development server) or when it throws; else that registration.
- `subscriptionIdOf(endpoint)` → base64url SHA-256, no padding (Web Crypto, no dependency).
- `saveSubscription(sub)` → `post("/me/push-subscriptions", { endpoint, keys })` from `sub.toJSON()` (R6). Endpoint and keys are capabilities: never logged or shown (SEC-10).
- `enablePush()` → `{ result, subscription }`, `result` one of `"on" | "denied" | "dismissed" | "unavailable" | "failed"`; never rejects. Called only when `pushRegistration()` was not `null`.
- `disablePush(sub)` → `DELETE /me/push-subscriptions/<id>` (an `ApiError` with status 404 counts as removed), then `sub.unsubscribe()`; any other failure rejects and leaves the subscription (R3, R4: the switch stays on).
- `forgetThisDevice()` → never rejects (R11).

```javascript
// Permission first, as the first await of the tap: iOS asks only from a user gesture (R2).
export async function enablePush() {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { result: permission === "denied" ? "denied" : "dismissed" };
  let publicKey;
  try { ({ publicKey } = await get("/push/public-key")); } catch { return { result: "unavailable" }; }
  let subscription;
  try {
    // ready, not getRegistration: subscribe needs an active worker; ready settles since one is registered.
    const { pushManager } = await navigator.serviceWorker.ready;
    subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
    await saveSubscription(subscription);
    return { result: "on", subscription };
  } catch {
    await subscription?.unsubscribe().catch(() => {}); // never a browser subscription without a server copy (R4)
    return { result: "failed" };
  }
}

// Before the Firebase sign-out: the DELETE needs the token (SEC-3). getRegistration, never ready: sign-out
// must not wait for a worker that may never activate. Each step may fail alone; the DELETE waits 3 s at most.
export async function forgetThisDevice() {
  const sub = await (await pushRegistration())?.pushManager.getSubscription().catch(() => null);
  if (!sub) return;
  const timeout = new Promise((resolve) => setTimeout(resolve, 3000));
  const removal = subscriptionIdOf(sub.endpoint).then((id) => del(`/me/push-subscriptions/${id}`));
  await Promise.race([removal.catch(() => {}), timeout]); // a stale copy is removed by the 410 cleanup
  await sub.unsubscribe().catch(() => {});
}
```

`keyBytes(base64url)` (private): `-`→`+`, `_`→`/`, `atob`, `Uint8Array.from` (a `Uint8Array` works on every engine; a key string does not).

### Step 3. `memberPreferences.js` (pure, JS-8)

- Preferences form: drop `digestTime` from `toForm`, `checkForm`, `toBody` (→ `{ timeBudget }`) and `apiFieldErrors`; update the comments.
- `ERROR` gains `quietMissing`, `quietSame`, `quietHours` (same `pages.settings.preferences.errors` prefix; `digestTime` kept and reused).
- `toDigestForm(profile)` → `{ digestTime: profile?.digestTime ?? DEFAULT_DIGEST_TIME, quietFrom: profile?.quietHours?.from ?? "", quietTo: …to ?? "" }`.
- `checkDigestForm(form)` → errors by `digestTime`, `quietFrom`, `quietTo`, all with `DIGEST_TIME`: bad digest time → `digestTime`; both quiet fields empty → none; one empty → `quietMissing` on it; a bad quiet time → `digestTime` on it ("Give a time as HH:MM."); valid and equal → `quietSame` on `quietTo` (R8).
- `toDigestBody(form)` → `{ digestTime, quietHours: both empty ? null : { from, to } }` (R7).
- `apiDigestErrors(fields)` → `digestTime` → `ERROR.digestTime`; `quietHours` → `quietFrom: ERROR.quietHours`; `null` when neither is named.

### Step 4. `household.js`

In `pickPreferences` add `quietHours` to the parameters and `...(quietHours && { quietHours })`; update the `profile` comment.

### Step 5. `DigestSettings.vue` (`<script setup>`, about 150 lines, VUE-1)

- State: `registration`, `subscription`, `checked`, `busy`, `pushMessage` (translation key), and `form`, `errors`, `pending`, `saved`, `saveReason` as in `SettingsView`.
- `onMounted`: `form = toDigestForm(household.profile)` (the parent renders it only when loaded); `registration = await pushRegistration()`; `subscription = await registration?.pushManager.getSubscription()`; when present, `saveSubscription` in a `try` → on failure `pushMessage = …push.saveError` (R1, R6); `checked = true`.
- Template: `h2` "Notifications"; until `checked` nothing; without `registration` a hint paragraph (R5); else a `v-switch` "Daily digest on this device", `:model-value="!!subscription"`, `:loading`/`:disabled="busy"`, `@update:model-value="toggle"`; `pushMessage` in a `v-alert` with `role="alert"`.
- `toggle(on)`: `busy` guard; on → `enablePush()` stays the first await; `"on"` → `subscription = answer.subscription`; `denied`/`unavailable`/`failed` → their message (`dismissed` → none). Off → `disablePush(subscription)`, then `subscription = null`; a rejection → `push.removeError`, switch stays on.
- The form: `type="time"` digest time (the existing `preferences.digestTime` label and hint), quiet from, quiet until with the hint "Leave both empty for none.", Save; `saved` status and `saveReason` alert as in `SettingsView`. `save()` follows `SettingsView.save`: `checkDigestForm`, then `household.updateProfile(toDigestBody(form))`, `form = toDigestForm(answer)`; `apiDigestErrors` else `reasonOf` (VUE-7).
- One `errorText(key)` helper as in `SettingsView`; fields stacked; switch and button `min-height="44"` (VUE-6). No repeated comments.

### Step 6. `SettingsView.vue`

Delete the digest-time `v-text-field`; update the `errors` comment; import and add `<section v-if="household.state === 'loaded'" class="mb-6" data-testid="notifications"><DigestSettings /></section>` after the preferences section.

### Step 7. `auth.js`

`signOut()` starts with `await forgetThisDevice();` (comment: before Firebase, the DELETE needs the token, SEC-3; it never rejects and waits 3 s at most, so the sign-out always follows). `signIn`'s failure path also runs it; harmless.

### Step 8. Locales

`pages.settings.notifications`: `title`, `deviceSwitch`, `unsupported`, `quietFrom`, `quietTo`, `quietHint`, `save`, `saved`, `saveError`, `push.{denied,unavailable,failed,saveError,removeError}`. `push.unavailable` is true for a 503 and a network error alike ("Notifications cannot be turned on right now. Try again later."). `preferences.errors` gains `quietMissing`, `quietSame`, `quietHours`; `preferences.title` → "My time" / "Timpul meu"; `preferences.digestTime`, `digestHint`, `errors.digestTime` stay where they are (now used by `DigestSettings`). Romanian with diacritics.

## Interfaces and data

- UI: Settings gets a Notifications section (switch or hint; digest time, quiet from/until, Save). The preferences form no longer has the digest time; its PATCH sends only `timeBudget`.
- API calls (existing routes): `GET /api/push/public-key`, `POST /api/me/push-subscriptions { endpoint, keys }`, `DELETE /api/me/push-subscriptions/:id`, `PATCH /api/me { digestTime, quietHours }`.
- Worker: `push` and `notificationclick` handlers in the existing worker. No data model change, no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/push.spec.js` | `subscriptionIdOf` equals `node:crypto` `createHash("sha256")…digest("base64url")` of an FCM endpoint | R3 | new |
| T2 | same | `enablePush` with permission granted: `subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array })`, `POST` with `{ endpoint, keys }`, `{ result: "on", subscription }` | R2 | new |
| T3 | same | a failed `POST` unsubscribes and gives `"failed"`; a 503 key gives `"unavailable"` without `subscribe`; `denied` never fetches the key | R4 | new |
| T4 | same | `disablePush` sends `DELETE` with the hashed ID, then unsubscribes; a 404 also unsubscribes | R3 | new |
| T5 | same | `forgetThisDevice` with a rejected `DELETE` still unsubscribes and resolves | R11 | new |
| T6 | `web/src/__tests__/memberPreferences.spec.js` | `toDigestForm` defaults and stored values; `toDigestBody` gives `null` when cleared, `{ from, to }` when set | R7 | new |
| T7 | same | `checkDigestForm`: one-sided, `7:30`, equal from/to; `apiDigestErrors` maps `quietHours` | R8 | new |
| T8 | `web/src/components/__tests__/DigestSettings.spec.js` (`@/push.js` mocked) | subscribed → switch on and `saveSubscription` called; a failed re-save shows the message, switch on | R1, R6 | new |
| T9 | same | switch on → `enablePush`; `"denied"` → switch off and the denied text; no registration → hint, no switch | R2, R4, R5 | new |
| T10 | same | Save sends one `PATCH` with `digestTime` and `quietHours`; only "from" filled → field error, no `PATCH` | R7, R8 | new |
| T11 | `web/src/stores/__tests__/auth.spec.js` | `signOut` calls `forgetThisDevice` before `firebaseSignOut` | R11 | new |
| T12 | `web/src/stores/__tests__/household.spec.js` | the preferences test also keeps `quietHours` | R7 | existing, extended |
| T13 | `web/src/__tests__/memberPreferences.spec.js`, `web/src/views/__tests__/SettingsView.spec.js` | digest-time assertions removed from the preferences form (requirement moved, TEST-7); the API-error test uses `timeBudget` instead of `digestTime`; the PATCH body is `{ timeBudget }` | R7 | existing, changed |

R12: the existing `web/src/i18n/__tests__/locales.spec.js` checks that both languages have the same keys.

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint`; `npm --prefix web run build` (expected: `dist/sw.js` contains `importScripts("push-sw.js")`, `dist/push-sw.js` exists).

Manual (task-testing, R9, R10): `api/.env` with `VAPID_*` and `DIGEST_SCHEDULER=on`, digest time one minute ahead; `npm --prefix web run build && npm --prefix web run preview`; in Chromium turn the switch on, wait for the notification (title, body, icon), tap it with the app open (focused, on `/today`) and closed (new window on `/today`); sign out and check the subscription document is gone in the emulator UI.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

## Size

- Production code, formatted: about 307 changed lines: `push-sw.js` ~30, `vite.config.js` ~2, `push.js` ~60, `memberPreferences.js` ~45 (15 removed, 30 added; constants and `ERROR` reused), `DigestSettings.vue` ~150 (script ~65, template ~85), `SettingsView.vue` ~14 (10 removed, 4 added), `household.js` ~3, `auth.js` ~3.
- 8 code files plus the locale pair (~20 lines each, not counted); no new runtime dependency.
- Increment budget: fits (about 300 lines, 9 files with the locale pair counted as one). If the code passes about 330 lines, the developer stops and the split offered in the scope applies (digest time and quiet hours to a follow-up, digest time stays in the preferences form).

## Risks

- A worker error stops app updates: the script is small, guarded (`try` around `json()` and the click), checked by `npm run build` and by hand on `vite preview`.
- Safari gesture rules: `requestPermission` is the first await of the tap; the key is fetched after permission (allowed once granted).
- `DigestSettings.vue` passing about 200 lines (VUE-1): planned at ~150.
- `disablePush`: a successful `DELETE` followed by a failed `unsubscribe` leaves a browser subscription without a server copy; the switch shows on, and the next Settings visit saves it again (R6), so the state is truthful.
- First visit straight to Settings: `getRegistration()` may run before `useRegisterSW` registers, showing the R5 hint once; a reload shows the switch. Accepted (rare: the app is installed from an earlier visit).
- `forgetThisDevice` timeout: a `DELETE` slower than 3 s may still complete after the Firebase sign-out (then 401) and leave the server copy; the 410 cleanup removes it later.

## Changes since the previous version

- C1: about 330 → about 307 lines, with a per-file table. `digestPreferences.js` dropped: the digest helpers live in `memberPreferences.js` and reuse `DIGEST_TIME`, `DEFAULT_DIGEST_TIME`, `ERROR` (no moved constants, no moved locale keys); `enablePush` returns the subscription (no second `getSubscription` in the component); `activeRegistration` merged into `enablePush`; one `errorText` helper; split trigger lowered from 350 to 330.
- Suggestions taken: URL resolution inside the `try` with a `/today` fallback; `includeUncontrolled: true`; a 3 s limit on the sign-out `DELETE`; old T6 (overlapping T10) dropped; `push.unavailable` worded for a 503 and a network error.
