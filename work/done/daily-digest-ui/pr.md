---
task: daily-digest-ui
artifact: pr
branch: daily-digest-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/47
---

# feat(web): daily digest notifications in the browser

## Summary

A member turns the daily digest on for this device in a new Notifications section of Settings; the service worker shows the digest and opens Today when it is tapped, and sign-out removes the device's subscription first. Closes TD-daily-digest-3 and KI-push-subscriptions-api-1. The digest-time move and the quiet-hours fields (scope R7, R8) were split out to `digest-quiet-hours-ui` (TD-daily-digest-ui-1).

## Changes

- `web/public/push-sw.js` (new) and `web/vite.config.js`: a classic script imported by the generated Workbox worker (`workbox.importScripts`); `push` shows `{ title, body, tag }` with the app icon, `notificationclick` focuses an open window and moves it to `/today`, or opens a new one; foreign or malformed URLs fall back to `/today` (SEC-9).
- `web/src/push.js` (new): the only module that touches the Push API: support check, subscription ID (base64url SHA-256 of the endpoint, Web Crypto), `enablePush` (permission first, then key, subscribe, save; never leaves a browser subscription without a server copy), `disablePush`, re-save, and `forgetThisDevice` (never rejects, waits 3 s at most).
- `web/src/components/DigestSettings.vue` (new) and `web/src/views/SettingsView.vue`: the Notifications section with the "Daily digest on this device" switch, or a hint where push is not possible (no `PushManager`, no worker, iOS Safari outside the home-screen app); the subscription is saved again on each visit; translated messages for denied, unavailable, failed, save and remove errors.
- `web/src/stores/auth.js`: `signOut` removes this device's subscription before the Firebase sign-out (the DELETE needs the token); a failure never blocks the sign-out.
- `web/src/i18n/locales/pages/{ro,en}.json`: `pages.settings.notifications.*`.
- Tests: `push.spec.js`, `DigestSettings.spec.js` (new), one new test in `auth.spec.js`.
- Size: 281 production lines in 6 files, no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (push works only on a build, not on the dev server):

1. `api/.env` with the `VAPID_*` values and `DIGEST_SCHEDULER=on`; `npm --prefix web run build && npm --prefix web run preview`.
2. Sign in, reload, open Settings: the switch is off. Turn it on: permission is asked, `POST /api/me/push-subscriptions` returns 201 and the switch stays on.
3. Set the digest time (preferences form) one minute ahead: the digest notification shows the chore count, the titles and the app icon.
4. Tap it with the app open (focused and moved to `/today`) and with the app closed (new window on `/today`).
5. Turn the switch off (`DELETE` 204, no browser subscription); turn it on again and sign out: the subscription document is gone.
6. On the dev server, or without `PushManager`, the section shows the hint instead of the switch.

The test report verified 19 exploratory checks in Chrome against the emulators and the real push service, including error paths (503 key, failed save, failed delete, denied permission, non-JSON and foreign-URL payloads).

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 3 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- TD-daily-digest-ui-1: no quiet-hours fields; the digest time stays in the preferences form (scope R7, R8); removed by `digest-quiet-hours-ui`.

## Follow-ups

- digest-quiet-hours-ui: digest time and quiet hours in the Notifications section; the preferences form drops the digest time.
- Known limitations: on the first visit, before a reload, a tap focuses the open window without moving it to `/today`; sign-out with an unreachable API leaves the server copy until the 410 cleanup; the API suite failed once in three runs during testing (`api/` unchanged on this branch).
