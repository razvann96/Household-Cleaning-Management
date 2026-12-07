---
task: today-room-checkoff
artifact: pr
branch: today-room-checkoff
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/31
---

# feat(today): check off a whole room from Today

## Summary

A member can now record a whole room in one step from Today ("the whole kitchen is done"). A "Check off a room" button opens a dialog: pick a room, every chore of that room is listed (due ones ticked as Done), each ticked chore can be set to Done or Skip, and an optional total time can be given. Save sends one request to the existing room completion route (D79). A snackbar shows the counts, and its Undo deletes every completion that was recorded. All new text is in Romanian and English; the API is unchanged.

## Changes

- `web/src/roomCheckoff.js` (new): pure helpers for the room list (from the chores' room copies, sorted), the default ticks (overdue or today → Done), the minutes check (integer 0–600), the request body and the snackbar notice (done, skipped, already recorded today).
- `web/src/stores/plan.js`: `completeRoom` (one `POST /api/households/:householdId/rooms/:roomId/completions`, then the plan is fetched again; one request at a time) and `undoAll` (one `DELETE` per completion, a 404 counts as undone, then one refresh); `undo` now shares the 404-tolerant `remove`.
- `web/src/components/RoomCheckoffDialog.vue` (new): loads the chores when it opens (loading, error with Retry, empty states), room select, one row per chore with a checkbox, due chip and Done/Skip toggle, "Total time (min)" field, Save disabled with nothing ticked or while saving; a failed save keeps the dialog and its ticks and shows one translated error, or the minutes error by the field. Checkboxes are 44 px and drawn with inline SVG.
- `web/src/views/TodayView.vue`: the button (also when the plan is empty), the dialog, the room notice with Undo all; the single-chore notice and Undo are unchanged.
- `web/src/svgIcon.js` (new): the `svgIcon` helper moved unchanged out of `AppNavigation.vue`, now shared by the navigation and the dialog's checkboxes.
- `web/src/i18n/locales/today/{ro,en}.json`: `today.room.*` texts.
- Tests: `web/src/__tests__/roomCheckoff.spec.js` (new), new cases in `web/src/stores/__tests__/plan.spec.js` and `web/src/views/__tests__/TodayView.spec.js` (dialog, rows and default ticks, checkbox icons, body with Skip and minutes, notice, Undo all, errors, chores load Retry).
- Size: 372 changed production code lines plus 34 JSON lines in 8 files, over the ~300 budget (accepted by the user on 2026-12-07); no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Expected: API 143 passed, web 174 passed.

Manual checks (with the emulators, seeded data, the API and the web app running, signed in as a demo user):

- On Today, tap "Check off a room" and pick Kitchen: every Kitchen chore is listed, including other members' chores; the due ones are ticked as Done.
- At 360 px (RO): every row draws a checkbox (a tick only on ticked rows), every control is at least 44 px, nothing scrolls sideways.
- Set one chore to Skip, enter 45 minutes and Save: one POST to `rooms/kitchen/completions`, the dialog closes, the plan is fetched again and the snackbar reads "Bucătărie: făcute: …, sărite: …".
- Tap Undo: one DELETE per recorded completion, then the plan is fetched again.
- Enter 601 or 2.5 minutes: the field shows an error and nothing is sent. A failed save keeps the dialog open with its ticks and shows one error.
- Switch to English: every new label and message is in English. The navigation icons look as before.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 2 | approved |
| Tests | `test-report.md`, round 2 | pass |

## Tech debt

- None in code (no placeholders). Review findings accepted as debt: F1, `RoomCheckoffDialog.vue` (232 lines) and `TodayView.vue` (212) are over the ~200-line guide (VUE-1), split the row and the snackbar into components when they grow again; F2, `DUE_COLORS` is copied from `ChoreRow.vue` (JS-4), move it to a shared module.

## Follow-ups

- room-page-checkoff: the same check-off from the Room page (only if wanted).
- Known issue (minor): Vuetify's built-in icons are not drawn anywhere in the app (no icon font, D32), for example the `v-select` dropdown arrow; the selects still open by click and keyboard.
- Known issue (minor): after a failed Undo, the undo error stays on Today while the room dialog is used again (existing behavior).
- Review F3: one unidentified intermittent web test failure during development; not reproduced since.
