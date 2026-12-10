---
task: daily-digest-ui
artifact: test-report
round: 1
tested_commit: e0f9856
verdict: pass            # pass | fail
---

# Test report: daily-digest-ui, round 1

## Environment

- Node.js 24.15.0, npm `ci` installs; Windows 11 Pro (Git Bash); OpenJDK 21.0.13; Google Chrome (stable) driven by Playwright 1.65.2, headed, persistent profile in a temporary folder, notifications permission granted
- Firestore, Auth and Storage emulators (`demo-household-cleaning`, in memory); API `node src/server.js` on 3000 with `DIGEST_SCHEDULER=on`, fresh VAPID keys, `VAPID_SUBJECT=mailto:admin@example.com`; all configuration from the process environment (no `api/.env`, no `web/.env.local`)
- Web: `vite build` with `NODE_ENV=development --mode development` into a temporary out-dir, served by `vite preview` on 4173 (`/api` proxied). Deviation from the plain build: a production build drops the emulator hooks (`import.meta.env.DEV`), so sign-in to the emulators is impossible there; the output was checked to contain `DEV:!0`, `sw.js` with `importScripts("push-sw.js")` and `push-sw.js`
- Push service: the real one (FCM, `fcm.googleapis.com`) for the success path; CDP `ServiceWorker.deliverPushMessage` for the extra payload and tap cases

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), build (`npm --prefix web run build`: OK, `dist/sw.js` has `importScripts("push-sw.js")`, `dist/push-sw.js` exists) and test: web 260 passed, 0 failed, 0 skipped (36 files); API 234 passed, 0 failed, 0 skipped (the first of three runs reported 231 tests with 1 failure, output not kept; see known issues)
- Lint (API and web): no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`push.spec.js`: "subscriptionIdOf gives the API's ID …") | pass |
| T2 | yes (`push.spec.js`: "enablePush asks permission, subscribes with the server key …") | pass |
| T3 | yes (`push.spec.js`: "enablePush leaves no browser subscription when the save fails", "… unavailable without a server key, and denied without fetching it") | pass |
| T4 | yes (`push.spec.js`: "disablePush deletes the server copy by its ID, then unsubscribes; a 404 …") | pass |
| T5 | yes (`push.spec.js`: "forgetThisDevice unsubscribes and resolves even when the DELETE fails") | pass |
| T6 | yes (`DigestSettings.spec.js`: "shows the switch on for a subscribed device …", "keeps the switch on and shows the save message …") | pass |
| T7 | yes (`DigestSettings.spec.js`: "turning the switch on asks enablePush; denied …", "shows the hint instead of the switch …") | pass |
| T8 | yes (`auth.spec.js`: "signOut removes this device's push subscription before the Firebase sign-out") | pass |
| existing | `SettingsView.spec.js` (8 tests, unchanged), `locales.spec.js` | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T6; E1, E4 | pass |
| R2 | T2, T7; E2 | pass |
| R3 | T1, T4; E7 | pass |
| R4 | T3, T7; E6, E8, E9, E10 | pass |
| R5 | T7; E11, E12 | pass |
| R6 | T6; E4, E5 | pass |
| R7 | moved to `digest-quiet-hours-ui` (plan v3 split, user's choice 2026-12-10, TD-daily-digest-ui-1) | not in this task |
| R8 | moved to `digest-quiet-hours-ui` (plan v3 split, user's choice 2026-12-10, TD-daily-digest-ui-1) | not in this task |
| R9 | E3, E13, E14 | pass |
| R10 | E15, E16 (real clicks by the user) | pass |
| R11 | T5, T8; E17, E18 | pass |
| R12 | `locales.spec.js`; E19 | pass |

## Exploratory checks

One new member per sign-up through the Auth emulator popup, household from the "Garsonieră" template, one daily 1-minute chore. Settings opened after one reload, so the page is controlled by the worker.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | New member opens Settings (no subscription) | Notifications section with the switch off, no hint | switch present, off; no hint, no message | pass |
| E2 | Turn the switch on | key fetched, `subscribe`, `POST` saved, switch on | `GET /api/push/public-key` 200, `POST /api/me/push-subscriptions` 201; FCM endpoint in the browser; Firestore `users/<uid>/pushSubscriptions` holds one document whose ID equals `node:crypto` base64url SHA-256 of the endpoint; switch on, busy ~2.3 s | pass |
| E3 | Digest time 00:00 (preferences form), scheduler tick, Chrome reopened | real digest shown by the worker | `lastDigestDay` 2026-12-10; notification "3 treburi azi · 11 min", body the 3 chore titles, tag `daily-digest`, icon `/pwa-192x192.png`, `data.url` `/today` | pass |
| E4 | Open Settings again (subscribed) | subscription saved again, switch on | `POST` 200 (idempotent); switch on, no message; one server document | pass |
| E5 | Reload Settings with the `POST` answered 500 | save message, switch on, nothing removed | switch on; "Acest dispozitiv nu a putut fi confirmat … la următoarea vizită."; browser and server copies kept | pass |
| E6 | Turn off with the `DELETE` answered 500 | remove message, switch stays on | switch on; "Notificările nu au putut fi oprite. Încearcă din nou."; both copies kept | pass |
| E7 | Turn the switch off | `DELETE` with the hashed ID, unsubscribed | `DELETE …/HqPYjY…C7iE` 204; switch off; no browser subscription; no server document | pass |
| E8 | Turn on with the key route answered 503 | unavailable message, off, no subscribe | switch off; "Notificările nu pot fi pornite acum. Încearcă mai târziu."; no subscription anywhere | pass |
| E9 | Turn on with the `POST` answered 500 | failed message, off, browser subscription removed | switch visibly back to off after ~16 s (FCM subscribe); "Notificările nu au putut fi pornite pe acest dispozitiv. Încearcă din nou."; `getSubscription()` null, no server document | pass |
| E10 | Permission set to denied (CDP), turn on | denied text with how to allow, off, key not fetched | switch off; "Notificările sunt blocate pentru acest site. Permite-le din setările site-ului …"; no key request; no subscription | pass |
| E11 | Preview with `window.PushManager` removed (as iOS Safari outside the home-screen app) | hint, no switch | no switch; hint "Notificările au nevoie de un browser care le acceptă sau de aplicația instalată. Pe iPhone, …" | pass |
| E12 | Vite dev server (no worker), new member, Settings | hint, no switch | no registration; hint shown, no switch | pass |
| E13 | CDP push with a non-JSON payload | default notification, worker keeps running | "Household Cleaning", empty body, app icon; later pushes still shown | pass |
| E14 | CDP push `{ title, body, url: "https://evil.example/x", tag }` | shown with that title, body and tag | shown as sent (target checked in E16) | pass |
| E15 | App open on `/settings` (controlled), CDP digest with `url: "/today"`, user clicks the notification | window focused and moved to `/today` | worker log: `focus ok …/settings`, `navigate ok …/today`; page URL `/today` | pass |
| E16 | App tab closed (only `about:blank` open), CDP push with the foreign URL, user clicks | new window on `/today`, never the foreign site | new page `http://localhost:4173/today` | pass |
| E17 | Subscribed member signs out | `DELETE` before the Firebase sign-out, unsubscribed, signed out | `DELETE` 204, then `/sign-in` after 114 ms; no browser subscription, no server document, no user in IndexedDB | pass |
| E18 | Second member, switch on, sign out with the `DELETE` aborted | still unsubscribed and signed out | `net::ERR_FAILED` on the `DELETE`; `/sign-in` after 114 ms; no browser subscription; server copy left (expected: plan Risks, removed by the 410 cleanup) | pass |
| E19 | Read `pages.settings.notifications` in `ro.json` and `en.json` | every key in both, Romanian with diacritics | same 8 keys; texts as shown in E5–E11 and their English versions | pass |

Notes:

- E15, E16: in this Playwright-launched Chrome, a click on the native Windows toast never reached the worker (no `notificationclick` logged): Windows routes the toast activation to the installed Chrome profile, not to the temporary automation profile. With `--disable-features=NativeNotifications,SystemNotifications`, Chrome draws its own popup and the same clicks reached the worker. The worker code is the same; the native toast path in a normal Chrome profile was not checked.
- Not checked: a dismissed permission prompt (`"dismissed"`, no message; not an acceptance criterion; the real prompt cannot be closed from the script), iOS Safari on a device.

Cleanup: Chrome, API, preview, dev server and emulators stopped (in-memory data gone, ports free); profiles, VAPID keys, build output and scripts deleted.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| API suite flaky once: the first of three `npm --prefix api test` runs reported 231 tests with 1 failure (output not kept); the next two passed 234/234. `api/` is unchanged on this branch | minor |
| Sign-out with an unreachable API leaves the server copy of the subscription until the 410 cleanup (plan Risks; E18) | minor |

## Decision

pass: every test passes and every criterion this task still owns is met; R7 and R8 moved to `digest-quiet-hours-ui` (TD-daily-digest-ui-1). Continue with task-gitops.
