---
task: daily-digest-ui
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Daily digest in the browser (Settings and service worker)

## Summary

A new Notifications section in Settings (`DigestSettings.vue`) holds a per-device switch, the digest time (moved out of the preferences form) and quiet hours. A small browser-edge module `push.js` wraps the Push API and the three push routes; the auth store calls it before the Firebase sign-out. A classic script `public/push-sw.js`, imported by the generated Workbox worker, shows the digest and opens `/today` on tap.

## Context

- `web/vite.config.js`: `generateSW`, `registerType: "prompt"`, no `devOptions` (D140); `workbox.importScripts` exists in the `generateSW` options (scope sources).
- `api/src/routes/push.js`: `GET /api/push/public-key` → `{ publicKey }` or 503; `POST /api/me/push-subscriptions` → 201/200 `{ id }`, 400 `fields`; `DELETE …/:id` → 204 or 404. ID = `createHash("sha256").update(endpoint).digest("base64url")` (D163).
- `api/src/validation/users.js`: `quietHours` is `{ from, to }` (both `HH:MM`, different) or `null`; `PATCH /api/me` answers the profile with `quietHours` when set.
- `api/src/digest/digest.js`: payload `{ title, body, url: "/today", tag: "daily-digest" }`.
- `web/src/memberPreferences.js` and `SettingsView.vue`: the digest time lives in the preferences form today; `SettingsView` is 259 lines (TD-member-settings-ui-F1).
- `web/src/stores/household.js`: `pickPreferences` drops unknown keys, so `quietHours` must be added; `updateProfile` replaces `profile` after a PATCH.
- `web/src/stores/auth.js`: `signOut()` → `firebaseSignOut`; `AppNavigation.vue` shows a snackbar when it rejects.
- jsdom in Vitest has `crypto.subtle` (checked), no `navigator.serviceWorker` and no `PushManager`.
- Built icons (`dist/`): `pwa-192x192.png` from the `minimal-2023` preset.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/public/push-sw.js` | create | `push` and `notificationclick` listeners (R9, R10) |
| 2 | `web/vite.config.js` | modify | `workbox.importScripts: ["push-sw.js"]` |
| 3 | `web/src/push.js` | create | Push API edge: support check, ID, enable, disable, re-save, sign-out cleanup (R1–R6, R11) |
| 4 | `web/src/digestPreferences.js` | create | pure digest form helper: `toDigestForm`, `checkDigestForm`, `toDigestBody`, `apiDigestErrors` (R7, R8) |
| 5 | `web/src/components/DigestSettings.vue` | create | the Notifications section: switch or hint, digest time, quiet hours, Save |
| 6 | `web/src/views/SettingsView.vue` | modify | drop the digest-time field; render `DigestSettings` when the profile is loaded |
| 7 | `web/src/memberPreferences.js` | modify | drop `digestTime` from `toForm`, `checkForm`, `toBody`, `apiFieldErrors`, `ERROR` |
| 8 | `web/src/stores/household.js` | modify | `pickPreferences` keeps `quietHours` |
| 9 | `web/src/stores/auth.js` | modify | `signOut` awaits `forgetThisDevice()` first (R11) |
| 10 | `web/src/i18n/locales/pages/{ro,en}.json` | modify | `pages.settings.notifications.*`; preferences title "My time"; digest keys moved (R12) |

## Steps

### Step 1. Worker script and config

Create `web/public/push-sw.js`, a classic script that reaches every worker global through `self`, so the browser globals of `eslint.config.js` cover it. The URL from the payload is resolved against the worker's origin and used only when same-origin (an open redirect otherwise; SEC-9 allow-list). If focus or `navigate` rejects (an uncontrolled window, an engine without `WindowClient.navigate`), `openWindow` still runs (R10). In `vite.config.js` add `importScripts: ["push-sw.js"]` to `workbox`, with a comment that the file is not bundled.

```javascript
// Classic script loaded by the generated worker (workbox.importScripts): not bundled, not unit-tested.
const FALLBACK = "/today";
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data?.json() ?? {}; } catch { /* not JSON: show the defaults */ }
  event.waitUntil(self.registration.showNotification(data.title ?? "Household Cleaning", {
    body: data.body, tag: data.tag, icon: "/pwa-192x192.png", data: { url: data.url },
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url ?? FALLBACK, self.location.origin);
  const url = target.origin === self.location.origin ? target.href : new URL(FALLBACK, self.location.origin).href;
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window" }); // controlled windows only
    try {
      await open.focus(); // throws on undefined too
      await open.navigate(url);
    } catch {
      await self.clients.openWindow(url);
    }
  })());
});
```

### Step 2. `push.js` (the only module that touches `PushManager`; calls the API through `http.js`, VUE-3)

Exports, each `async`:

- `pushRegistration()` → `null` without `serviceWorker`, `PushManager` or `Notification` (iOS Safari outside the home-screen app has no `PushManager`), or when `navigator.serviceWorker.getRegistration()` is empty (development server); else that registration. `getSubscription` needs no active worker.
- `activeRegistration()` (private, enable path only) → `navigator.serviceWorker.ready`, awaited only after `pushRegistration()` found one: `subscribe` needs an active worker, and `ready` never settles without one.
- `subscriptionIdOf(endpoint)` → base64url SHA-256, no padding (Web Crypto, no dependency).
- `saveSubscription(sub)` → `post("/me/push-subscriptions", { endpoint, keys })` from `sub.toJSON()` (R6). The endpoint and keys are capabilities: never logged or shown (SEC-10).
- `enablePush()` → `"on" | "denied" | "dismissed" | "unavailable" | "failed"`; never rejects.
- `disablePush(sub)` → `DELETE /me/push-subscriptions/<id>` (404 counts as removed), then `sub.unsubscribe()`; any other failure rejects and leaves the subscription (R3, R4: the switch stays on).
- `forgetThisDevice()` → never rejects (R11).

```javascript
// Permission first, as the first await of the tap: iOS asks only from a user gesture (R2).
export async function enablePush() {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "dismissed";
  let publicKey;
  try { ({ publicKey } = await get("/push/public-key")); } catch { return "unavailable"; } // 503: push off
  let sub;
  try {
    sub = await (await activeRegistration()).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
    await saveSubscription(sub);
    return "on";
  } catch {
    await sub?.unsubscribe().catch(() => {}); // never a browser subscription without a server copy (R4)
    return "failed";
  }
}

// Before the Firebase sign-out: the DELETE needs the token (SEC-3). getRegistration, never ready: sign-out
// must not wait for a worker that may never activate. Each step may fail alone (R11).
export async function forgetThisDevice() {
  const sub = await (await pushRegistration())?.pushManager.getSubscription().catch(() => null);
  if (!sub) return;
  try { await del(`/me/push-subscriptions/${await subscriptionIdOf(sub.endpoint)}`); } catch { /* 410 heals it later */ }
  await sub.unsubscribe().catch(() => {});
}
```

`enablePush` is called only when `pushRegistration()` was not `null`. `keyBytes(base64url)` (private): `-`→`+`, `_`→`/`, `atob`, `Uint8Array.from` (a `Uint8Array` works on every engine; a key string does not). `pushRegistration` itself is wrapped in `try`/`catch` → `null`.

### Step 3. `digestPreferences.js` (pure, JS-8)

- `TIME = /^([01]\d|2[0-3]):[0-5]\d$/` (moved from `memberPreferences.js`, same as the API's `checkDigestTime`); `ERROR` keys under `pages.settings.notifications.errors`: `time`, `quietMissing`, `quietSame`, `quietHours`.
- `toDigestForm(profile)` → `{ digestTime: profile?.digestTime ?? "08:00", quietFrom: profile?.quietHours?.from ?? "", quietTo: …to ?? "" }`.
- `checkDigestForm(form)` → errors by `digestTime`, `quietFrom`, `quietTo`: bad digest time → `time`; both quiet fields empty → none; one empty → `quietMissing` on it; a bad time → `time`; valid and equal → `quietSame` on `quietTo` (R8).
- `toDigestBody(form)` → `{ digestTime, quietHours: both empty ? null : { from, to } }` (R7).
- `apiDigestErrors(fields)` → `digestTime` → `time`; `quietHours` → `quietFrom: quietHours`; `null` when neither is named.

### Step 4. `memberPreferences.js`, `household.js`

Remove every `digestTime` path and `DIGEST_TIME`/`DEFAULT_DIGEST_TIME` from `memberPreferences.js`; `toBody` returns `{ timeBudget }`. In `pickPreferences` add `...(quietHours && { quietHours })` and update the `profile` comment.

### Step 5. `DigestSettings.vue` (`<script setup>`, under 200 lines, VUE-1)

- State: `registration`, `subscription`, `checked` (support checked), `busy`, `pushMessage` (translation key), and the form trio (`form`, `errors`, `pending`, `saved`, `saveReason`) as in `SettingsView`.
- `onMounted`: `registration = await pushRegistration()`; then `subscription = await registration?.pushManager.getSubscription()`; when present, `saveSubscription` in a `try` → on failure `pushMessage = …push.saveError` (R1, R6). `form = toDigestForm(household.profile)` (rendered only when loaded).
- Template: `h2` "Notifications"; until `checked` nothing; without `registration` a hint paragraph (R5); else a `v-switch` "Daily digest on this device" with `:model-value="!!subscription"`, `:loading`/`:disabled="busy"`, `@update:model-value="toggle"`; `pushMessage` in a `v-alert` with `role="alert"`.
- `toggle(on)`: `busy` guard; on → `enablePush()` stays the first await; `"on"` → `subscription = await getSubscription()`; `denied`/`unavailable`/`failed` → their message (`dismissed` → none). Off → `disablePush(subscription)` then `subscription = null`; a rejection → `push.removeError`, switch stays on.
- The form: `type="time"` digest time (the old label and hint), quiet from, quiet until with a hint "Leave both empty for none.", Save. `save()` copies `SettingsView.save`: `checkDigestForm`, then `household.updateProfile(toDigestBody(form))`, `form = toDigestForm(answer)`; `apiDigestErrors` else `reasonOf` (VUE-7).
- Fields stacked; switch and buttons `min-height="44"` (VUE-6).

### Step 6. `SettingsView.vue`

Delete the digest-time `v-text-field`; import and add `<section v-if="household.state === 'loaded'" class="mb-6" data-testid="notifications"><DigestSettings /></section>` after the preferences section. The file shrinks by about 8 lines.

### Step 7. `auth.js`

`signOut()` starts with `await forgetThisDevice();` (comment: before Firebase, the DELETE needs the token, SEC-3; it never rejects, so it never blocks the `signOut(auth)` call). `signIn`'s failure path also runs it; harmless.

### Step 8. Locales

`pages.settings.notifications`: `title`, `deviceSwitch`, `unsupported`, `quietFrom`, `quietTo`, `quietHint`, `digestTime`, `digestHint` (moved), `save`, `saved`, `saveError`, `push.{denied,unavailable,failed,saveError,removeError}`, `errors.{time,quietMissing,quietSame,quietHours}`. Remove `preferences.digestTime`, `digestHint`, `errors.digestTime`; `preferences.title` → "My time" / "Timpul meu". Romanian with diacritics.

## Interfaces and data

- UI: Settings gets a Notifications section (switch or hint; digest time, quiet from/until, Save). The preferences form no longer has the digest time; its PATCH sends only `timeBudget`.
- API calls (existing routes): `GET /api/push/public-key`, `POST /api/me/push-subscriptions { endpoint, keys }`, `DELETE /api/me/push-subscriptions/:id`, `PATCH /api/me { digestTime, quietHours }`.
- Worker: `push` and `notificationclick` handlers in the existing worker. No data model change, no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/push.spec.js` | `subscriptionIdOf` equals `node:crypto` `createHash("sha256")…digest("base64url")` of an FCM endpoint | R3 | new |
| T2 | same | `enablePush` with permission granted: `subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array })`, `POST` with `{ endpoint, keys }`, `"on"` | R2 | new |
| T3 | same | a failed `POST` unsubscribes and gives `"failed"`; a 503 key gives `"unavailable"` without `subscribe`; `denied` never fetches the key | R4 | new |
| T4 | same | `disablePush` sends `DELETE` with the hashed ID, then unsubscribes; a 404 also unsubscribes | R3 | new |
| T5 | same | `forgetThisDevice` with a rejected `DELETE` still unsubscribes and resolves | R11 | new |
| T6 | same | `pushRegistration` is `null` without `PushManager` and without a registration | R5 | new |
| T7 | `web/src/__tests__/digestPreferences.spec.js` | `toDigestForm` defaults and stored values; `toDigestBody` gives `null` when cleared, `{ from, to }` when set | R7 | new |
| T8 | same | `checkDigestForm`: one-sided, `7:30`, equal from/to; `apiDigestErrors` maps `quietHours` | R8 | new |
| T9 | `web/src/components/__tests__/DigestSettings.spec.js` (`@/push.js` mocked) | subscribed → switch on and `saveSubscription` called; a failed re-save shows the message, switch on | R1, R6 | new |
| T10 | same | switch on → `enablePush`; `"denied"` → switch off and the denied text; no registration → hint, no switch | R2, R4, R5 | new |
| T11 | same | Save sends one `PATCH` with `digestTime` and `quietHours`; only "from" filled → field error, no `PATCH` | R7, R8 | new |
| T12 | `web/src/stores/__tests__/auth.spec.js` | `signOut` calls `forgetThisDevice` before `firebaseSignOut` | R11 | new |
| T13 | `web/src/stores/__tests__/household.spec.js` | the preferences test also keeps `quietHours` | R7 | existing, extended |
| T14 | `web/src/__tests__/memberPreferences.spec.js`, `web/src/views/__tests__/SettingsView.spec.js` | digest-time assertions removed (requirement moved, TEST-7); the API-error test uses `timeBudget` instead of `digestTime`; the PATCH body is `{ timeBudget }` | R7 | existing, changed |

R12: the existing `web/src/i18n/__tests__/locales.spec.js` checks that both languages have the same keys.

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint`; `npm --prefix web run build` (expected: `dist/sw.js` contains `importScripts("push-sw.js")`, `dist/push-sw.js` exists).

Manual (task-testing, R9, R10): `api/.env` with `VAPID_*` and `DIGEST_SCHEDULER=on`, digest time one minute ahead; `npm --prefix web run build && npm --prefix web run preview`; in Chromium turn the switch on, reload the page once (no `clientsClaim` with `registerType: "prompt"`, so a first load is uncontrolled), wait for the notification (title, body, icon), tap it with the app open (focused, on `/today`) and closed (new window on `/today`); sign out and check the subscription document is gone in the emulator UI.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

## Size

- Production code: about 330 changed lines in 9 code files: `push-sw.js` ~35, `vite.config.js` ~2, `push.js` ~75, `digestPreferences.js` ~50, `DigestSettings.vue` ~160, `SettingsView.vue` ~15, `memberPreferences.js` ~20 (removals), `household.js` ~3, `auth.js` ~4; the 2 translation files add ~25 lines each. No new runtime dependency.
- Increment budget: over by about 10% on lines, as the scope foresaw (280–320, the user kept the task whole); 10 files with the locale pair counted as one, as in pwa-install. If the code passes about 350 lines, the split offered in the scope applies: the digest-time and quiet-hours fields go to a follow-up and the digest time stays in the preferences form.

## Risks

- A worker error stops app updates: the script is small, guarded (`try` around `json()`), checked by `npm run build` and by hand on `vite preview`.
- `client.navigate` rejects for an uncontrolled window: `matchAll` lists controlled windows only, so an uncontrolled one gets `openWindow`.
- Safari gesture rules: `requestPermission` is the first await of the tap; the key is fetched after permission (allowed once granted).
- `DigestSettings.vue` passing about 200 lines (VUE-1): planned at ~160; if it passes 200, the developer records it in `dev-log.md` and review decides on debt.
- `disablePush`: a successful `DELETE` followed by a failed `unsubscribe` leaves a browser subscription without a server copy; the switch shows on, and the next Settings visit saves it again (R6), so the state is truthful.
- First visit straight to Settings: `getRegistration()` may run before `useRegisterSW` registers, showing the R5 hint once; a reload shows the switch. Accepted (rare: the app is installed from an earlier visit).
