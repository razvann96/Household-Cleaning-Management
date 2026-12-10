---
task: daily-digest-ui
artifact: dev-log
plan_version: 3
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: daily-digest-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Worker script and config"

- Commit: `854a5e6` feat(web): show the daily digest from the service worker
- Changes: `web/public/push-sw.js`: new classic script, `push` (title, body, tag, icon, `data.url`) and `notificationclick` (close, same-origin target, focus or open); `web/vite.config.js`: `workbox.importScripts: ["push-sw.js"]` with a comment
- Decisions: the URL check is a function of its own, `targetUrl(path)` (JS-4), instead of the `let url` block of the snippet; same behavior
- Tests: none (classic worker script, R9, R10 by hand). `npm run build`: `dist/sw.js` contains `importScripts("push-sw.js")`, `dist/push-sw.js` exists
- Review focus: `targetUrl` (SEC-9: a foreign or malformed URL gives `/today`); `navigate` only when the URL differs, its rejection caught (uncontrolled window: known limitation, plan Risks, C2); a worker error would stop app updates
- Deviation from the plan: none

## Increment 2: plan step "2. `push.js`"

- Commit: `d5b81a6` feat(web): add the push subscription edge module
- Changes: `web/src/push.js`: `pushRegistration`, `subscriptionIdOf`, `saveSubscription`, `enablePush`, `disablePush`, `forgetThisDevice`, private `keyBytes`; `web/src/__tests__/push.spec.js`: new
- Decisions: `SIGN_OUT_WAIT_MS = 3000` as a named constant (JS-1); `subscriptionIdOf` turns the digest into base64 with `btoa`, then swaps `+`/`/` and drops `=`
- Tests: T1 ID equals `node:crypto` base64url SHA-256 of an FCM endpoint; T2 permission → key → `subscribe({ userVisibleOnly, applicationServerKey: Uint8Array })` (bytes checked) → `POST { endpoint, keys }` → `"on"`; T3 failed `POST` unsubscribes and gives `"failed"`, 503 key gives `"unavailable"` without `subscribe`, `denied` never fetches the key; T4 `DELETE` with the hashed ID before `unsubscribe`, a 404 still unsubscribes; T5 `forgetThisDevice` with a rejected `DELETE` unsubscribes and resolves
- Review focus: `requestPermission` is the first await of `enablePush` (iOS gesture rule); no subscription left without a server copy (R4); `forgetThisDevice` never rejects (each step caught, race with the 3 s timer, timer cleared); nothing logs the endpoint or keys (SEC-10)
- Deviation from the plan: none

## Increment 3: plan step "6. Locales" (done before steps 3 to 5)

- Commit: `0f8a72c` feat(web): add the notification texts in romanian and english
- Changes: `web/src/i18n/locales/pages/{en,ro}.json`: `pages.settings.notifications.{title, deviceSwitch, unsupported, push.{denied, unavailable, failed, saveError, removeError}}`, after `preferences`
- Decisions: none
- Tests: `locales.spec.js` (same keys in both languages) passes
- Review focus: Romanian wording and diacritics; `denied` says how to allow notifications in the site settings
- Deviation from the plan: order only: the texts are committed before the component that shows them, so no commit renders a missing key; no change in content

## Increment 4: plan step "3. `DigestSettings.vue`"

- Commit: `fea694f` feat(web): add the notifications section with the device switch
- Changes: `web/src/components/DigestSettings.vue`: new, 96 lines; `web/src/components/__tests__/DigestSettings.spec.js`: new (`@/push.js` mocked)
- Decisions: the results `denied`, `unavailable`, `failed` are the message keys themselves (`dismissed` → none), so no lookup table; the `h2` is in the component, the `section` in the view; `min-height="44"` is a real `VSwitch` prop (VInput dimension props), VUE-6
- Tests: T6 subscribed → switch on and `saveSubscription` called with the subscription; a failed re-save shows `saveError` with the switch on. T7 switch on → `enablePush`; `"denied"` → switch off and the denied text; no registration → hint, no switch
- Review focus: `toggle` keeps `enablePush()` the first await (only sync code before it); `busy` guard; on a failed `disablePush` the subscription and the switch stay; `checked` is set after the re-save, so the switch cannot be tapped while the `POST` is in flight
- Deviation from the plan: none

## Increment 5: plan step "4. `SettingsView.vue`"

- Commit: `2c20042` feat(web): show the notifications section in settings
- Changes: `web/src/views/SettingsView.vue`: import `DigestSettings`, `<section class="mb-6" data-testid="notifications">` after the preferences section (+4 lines)
- Decisions: none
- Tests: `SettingsView.spec.js` passes unchanged (jsdom: no `serviceWorker`, so the section shows the hint)
- Review focus: none
- Deviation from the plan: none

## Increment 6: plan step "5. `auth.js`"

- Commit: `d193b18` feat(web): remove the device's push subscription before sign-out
- Changes: `web/src/stores/auth.js`: `signOut()` awaits `forgetThisDevice()` before `firebaseSignOut`; `web/src/stores/__tests__/auth.spec.js`: `@/push.js` mocked, one new test
- Decisions: none; `signIn`'s failure path goes through `signOut`, so it runs there too (harmless)
- Tests: T8 `signOut` calls `forgetThisDevice` before `firebaseSignOut`; the existing auth tests pass unchanged
- Review focus: sign-out can now take up to about 3 s longer when the API is slow; it is never blocked
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 234 passed, 0 failed (API unchanged; run once, after step 1) |
| test: `npm --prefix web run test:unit -- --run` | 260 passed, 0 failed (36 files) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built; `dist/sw.js` has `importScripts("push-sw.js")`, `dist/push-sw.js` exists |

Size: 281 changed lines of production code in 6 files (`push-sw.js` 61, `push.js` 114, `DigestSettings.vue` 96, `auth.js` 4, `SettingsView.vue` 4, `vite.config.js` 2), plus 24 locale lines; no new dependency. Above the plan estimate (about 225) and the critique estimate (240–260), inside the 300-line budget: prettier spreads the worker and `push.js` calls over more lines.

## Notes for testing

- Push works only on the build (`npm --prefix web run build && npm --prefix web run preview`), not on the dev server (D140), where the section shows the hint.
- `api/.env` needs the `VAPID_*` values and `DIGEST_SCHEDULER=on`; set the digest time (still in the preferences form) one minute ahead.
- R9, R10 by hand in Chromium: switch on, wait for the notification (title, body, icon), tap it with the app open after a reload (focused, on `/today`) and closed (new window on `/today`); sign out and check the subscription document is gone in the emulator UI.
- Check by hand that the switch visibly returns to off after `denied`, a dismissed prompt and `failed` (the unit test sets the value, it does not tap).
- Known limitation: on the first visit, before a reload, a tap focuses the open window but does not move it to `/today` (known limitation, plan Risks, C2). Opening Settings straight on the first visit may show the hint once; a reload shows the switch.
