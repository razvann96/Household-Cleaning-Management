---
task: daily-digest-ui
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: daily-digest-ui
roadmap_item: daily-digest-ui
---

# Scope: Daily digest in the browser (Settings and service worker)

## Goal

A member turns the daily digest on for this device in Settings, sets the digest time and quiet hours there, and receives the digest as a notification that opens Today when tapped. Closes TD-daily-digest-3 and KI-push-subscriptions-api-1.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Settings has a Notifications section with a "Daily digest on this device" switch | Given a browser with push support and a registered worker, when Settings opens, then the switch is on exactly when `pushManager.getSubscription()` returns a subscription. |
| R2 | Turning the switch on asks permission, subscribes and saves | Given permission not denied, when the member turns it on, then `Notification.requestPermission` runs from the tap, `pushManager.subscribe` uses the key from `GET /api/push/public-key` with `userVisibleOnly: true`, and the subscription is sent with `POST /api/me/push-subscriptions`. |
| R3 | Turning the switch off removes the device | Given a subscription, when the member turns it off, then `DELETE /api/me/push-subscriptions/:id` (id = base64url SHA-256 of the endpoint) is sent and the browser subscription is unsubscribed. |
| R4 | Failures leave a truthful state | Given permission denied, a 503 from the key route or a failed save, then the switch stays off, a translated message says why (denied: how to allow it in the browser) and no subscription is left without a server copy. |
| R5 | No push path shows a hint instead of the switch | Given no `PushManager`, no registered worker (development server) or iOS Safari outside the home-screen app, then the switch is hidden and a hint says notifications need a supporting browser or the installed app. |
| R6 | An existing subscription is saved again on each Settings visit | Given the browser is subscribed, when Settings loads, then the subscription is `POST`ed again (idempotent); a failure only shows the save message. |
| R7 | Digest time and quiet hours are set in the Notifications section | Given valid `HH:MM` values, when the member saves, then one `PATCH /api/me` sends `digestTime` and `quietHours` (`{ from, to }`, or `null` when cleared); the preferences form no longer holds the digest time. |
| R8 | Invalid quiet hours are refused before sending | Given only one of from/to, a bad time or `from` equal to `to`, when the member saves, then a translated field error shows and nothing is sent; API `fields` errors show on the fields. |
| R9 | The worker shows the digest | Given a push whose JSON data is `{ title, body, url, tag }`, then the worker shows a notification with that title, body and tag and the app icon. |
| R10 | Tapping the notification opens the plan | Given a shown digest, when it is tapped, then it closes and an open app window is focused and navigated to `url` (`/today`), else a new window opens there. |
| R11 | Sign-out removes this device's subscription first | Given a subscribed browser, when the member signs out, then the subscription is deleted on the API and unsubscribed in the browser before the Firebase sign-out; the browser unsubscribe runs even when the DELETE fails, and neither failure blocks the sign-out. |
| R12 | All new text is in Romanian and English | Every new label, hint and message exists in both locale files. |

## Out of scope

- A device list, a test-notification button, `pushsubscriptionchange` handling (little support; R6 heals instead).
- Notifications in the development server (no worker there, D140); push is tried on `vite preview` or a deployed build.
- Per-chore push (`notify: "push"`), a system daily cap (`notification-daily-cap`), sign-in inside the iOS home-screen app (`pwa-standalone-sign-in`).
- Fixing TD-pwa-install-F1/F2 and TD-member-settings-ui-F1 beyond moving the digest time out of the form.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `generateSW` + `workbox.importScripts` of `public/push-sw.js` | worker, precache and update prompt untouched; about 30 lines | classic script, not bundled; checked by hand, not unit-tested | chosen (user's choice) |
| `injectManifest` with our own `src/sw.js` | bundled, unit-testable | rewrites a working worker; more lines and risk | rejected |
| Firebase Cloud Messaging SDK | managed tokens | its own worker; API already uses VAPID `web-push` (D157) | rejected |
| New Notifications section (`DigestSettings.vue`), digest time moved in | all digest settings together; SettingsView shrinks | moves an existing field | chosen (user's choice) |
| Switch and quiet hours in the preferences form | smallest helper diff | SettingsView grows further past VUE-1 | rejected |
| Re-save the subscription on each Settings visit | heals 410 cleanup, eviction, shared-device sign-out | one small request per visit | chosen (user's choice) |

Sources:

- https://vite-pwa-org.netlify.app/workbox/inject-manifest
- `web/node_modules/workbox-build/build/types.d.ts:230` (`importScripts?: Array<string>` in the `generateSW` options)
- https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados
- https://developer.mozilla.org/en-US/docs/Web/Events/notificationclick
- https://developer.mozilla.org/en-US/docs/Web/API/Clients/openWindow
- https://web.dev/articles/push-notifications-common-notification-patterns

## Constraints and assumptions

- vite-plugin-pwa 2.0.0 with `generateSW` (D140); the API routes exist (push-subscriptions-api, digest-quiet-hours); the digest payload is `digestMessage`'s `{ title, body, url, tag }`.
- iOS 16.4+ allows push only in the home-screen app and only from a tap; a denied permission is not asked again.
- The household store's profile also keeps `quietHours`; no new dependency (Web Crypto for the ID).
- R9 and R10 have no unit test (classic worker script): task-testing checks them by hand on `vite preview` with the `VAPID_*` values in `api/.env` and `DIGEST_SCHEDULER=on`.
- The budget stays at about 300 lines and 10 files (the user kept the task whole).

## Impact

- Code areas touched: `web/public/push-sw.js` (new), `web/vite.config.js`, `web/src/push.js` (new), `web/src/components/DigestSettings.vue` (new), a small quiet-hours helper, `web/src/views/SettingsView.vue`, `web/src/memberPreferences.js`, `web/src/stores/household.js`, `web/src/stores/auth.js`, the two locale files.
- Blast radius: medium — touches sign-out and the service worker of every installed app; a worker error would stop updates.
- Increment budget: at the edge (about 280–320 lines, 9 code files plus the two locale files, no dependency); the user chose to keep it whole.

## Split and placeholders

Not needed (offered: the digest-time and quiet-hours fields as a follow-up; the user kept the task whole).

## Follow-ups

- None new.

## Open questions

- None
