---
task: ui-known-issue-fixes
artifact: pr
branch: ui-known-issue-fixes
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/75
---

# fix(web): one-day away period, Rooms highlight on a Room page, focus after a chore delete

## Summary

Closes three known issues in the web app: a member can save a one-day away period with one click (KI-vacation-mode-ui-2), the Rooms navigation item stays marked as current on a Room page (KI-rooms-chores-views-1), and keyboard focus lands on a sensible control after a chore is deleted (KI-chore-delete-ui-1). Web only; no API, data or dependency change.

## Changes

- One picked date saves as a one-day period (`from` = `to`); an empty field is still refused (`web/src/awayPeriod.js`).
- The Away field shows a persistent hint, in Romanian and English: one click picks a single day, two clicks a range (`AwayPeriodSettings.vue`, `i18n/locales/away/ro.json`, `en.json`).
- `/rooms` and `/rooms/:roomId` are now children of one component-less parent route, so the Rooms link (sidebar and bottom navigation) is active, with `aria-current="page"`, on a Room page; route names and paths are unchanged (`web/src/router/index.js`).
- `ChoreDeleteDialog` emits `deleted` after a successful delete (after closing, so Vuetify's focus trap no longer pulls the focus back); `ChoreRow` exposes `focusMenu()`; `RoomChores` then focuses the next row's ⋮, else the previous row's ⋮, else Add chore. Cancel and a failed delete keep today's behaviour.
- Tests: `awayPeriod.spec.js`, `AwayPeriodSettings.spec.js`, `App.spec.js`, `RoomView.spec.js`.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (emulators, seeded data, API and web dev servers, Chromium at 1280 px and 360 px):

- Open a Room (`/rooms/bathroom`): only Rooms is current (bold, primary colour, `aria-current="page"`) in the sidebar and in the bottom navigation; a signed-out visit to `/rooms/kitchen` still redirects to sign-in.
- Settings › Away: Save with an empty field shows "Pick the first and the last day." and sends nothing; one click on a day, Escape, Save sends `{"away":{"from":D,"to":D}}` and shows "Saved."; the hint shows in both languages.
- With the keyboard, delete a middle chore: focus on the next row's ⋮; the last chore: the previous row's ⋮; the only chore: Add chore. A stubbed 500 keeps the dialog open with the error.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- Known issue found in testing, also on `main`: after Cancel or Escape in the chore delete dialog, focus lands on `<body>` instead of the ⋮ that opened it (minor, accessibility).
