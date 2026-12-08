---
task: validation-messages
artifact: pr
branch: validation-messages
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/33
---

# feat(web): say why a request to the API failed

## Summary

When a request fails, the web app now shows what failed followed by why: no network, invalid data, session expired, not allowed, not found, conflict or server error, in Romanian and English, on every page and dialog. Before, each place showed one generic sentence whatever the cause. The API's own `error` text is still never shown, and the existing field messages and status-specific handling (409 on delete or completion, 404 on undo) stay as they were.

## Changes

- `web/src/apiErrors.js` (new): `reasonOfStatus` and `reasonOf` map a status or a failure to one of seven reason keys (0 → network, 400 → invalid, 401 → session, 403 → forbidden, 404 → notFound, 409 → conflict, anything else → server); `failureMessage(key, failure)` builds `{ type, key, reason }`.
- `web/src/i18n/locales/errors/{ro,en}.json` (new): the seven reason sentences. `auth.error.profile` added; 14 existing sentences per language in `rooms`, `onboarding`, `pages` and `today` lose their "try again" tail, which the reason now gives.
- `BaseState.vue`: optional `reason` prop appended to the message. `stores/household.js`: `errorStatus`, so the profile load can say why it failed.
- Load errors (Rooms, Room, Today, room check-off, onboarding templates, App profile load, Settings) pass the reason to `BaseState`.
- Write errors in the room, appliance and chore form and delete dialogs, Today (Done, Undo), room check-off save, onboarding create, Settings save, the language switcher and the sign-in profile `PUT` show the place's sentence and the reason.
- No API, data model or dependency change. Production code: 18 files (1 new), +200 / -67 lines; 12 locale files (2 new).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (`test-report.md`, E1–E27): with the emulators, the API and the web app running, make a request fail (for example by stubbing it in the browser, stopping the API, or deleting a room from another session) and check that the page or dialog shows its sentence followed by the matching reason, in both languages. A 409 on Done still shows "already recorded"; a 400 with a mapped field still shows only the field message; the API's `error` text never appears.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (API 147, web 211; 27 exploratory checks) |

## Tech debt

- None new. `TD-today-room-checkoff-F1` (`RoomCheckoffDialog.vue` 236 lines, `TodayView.vue` 216) and `TD-member-settings-ui-F1` (`SettingsView.vue` 251) grew by a few lines, as the user allowed; both stay open.
- Known issue: behind a proxy that answers 502 for a stopped API (the Vite dev proxy), the user reads the server reason, not the network one (follows R1, low).

## Follow-ups

- validation-on-blur: run each form's client checks when a field loses focus, not only on Save.
- session-expired-redirect: on a 401, sign out and go to sign-in with the current page as redirect (closes KI-auth-web-google-4).
