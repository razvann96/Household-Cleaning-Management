---
task: today-room-checkoff
artifact: dev-log
plan_version: 2
round: 2                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: today-room-checkoff

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Pure helpers"

- Commit: `f7ccd2b` feat(today): add room check-off helpers
- Changes: `web/src/roomCheckoff.js`: `MAX_MINUTES`, `roomsOf`, `defaultTicks`, `parseMinutes`, `roomBody`, `roomNotice`
- Decisions: `roomsOf` keeps the first copy of each room in a `Map`, then sorts with `localeCompare`
- Tests: T1 rooms once each, sorted; T2 only overdue/today ticked as `done`; T3 body without unticked chores, `minutes` only when given and a chore is Done; T4 `""`, `" 45 "`, and `601`/`2.5`/`1e2`/`-1`/`abc` rejected; T5 counts from `completions[].status`, `already` from `skipped`
- Review focus: `roomNotice` reads the API's `skipped` as "already recorded today" (D79), not as the Skip status
- Deviation from the plan: none

## Increment 2: plan step "2. Plan store"

- Commit: `f045c4f` feat(today): add room completion and undo-all to the plan store
- Changes: `web/src/stores/plan.js`: `remove` (404-tolerant DELETE) taken out of `undo`; new `roomPending`, `completeRoom`, `undoAll`
- Decisions: none
- Tests: T6 POST to the room path with the body, answered chores dropped, plan GET again, a second call while pending returns null without a POST; T7 three sequential DELETEs (404, 500, 204): all three sent, one refresh, one rejection
- Review focus: `undo` keeps its old behavior (no refresh when the DELETE fails); `completeRoom` does not refresh on failure (R10)
- Deviation from the plan: none

## Increment 3: plan step "3. Dialog"

- Commit: `202ae4f` feat(today): add the room check-off dialog
- Changes: `web/src/components/RoomCheckoffDialog.vue`: new dialog (loading/error/empty states, room select, rows with checkbox, due chip and Done/Skip toggle, minutes field, error alert, Save/Cancel, scoped 44 px checkbox rule)
- Decisions: `DUE_COLORS` copied from `ChoreRow.vue` (a `<script setup>` constant cannot be imported); `tick(id, true)` sets `"done"` (critique suggestion 1); `flex-grow-0` on the checkbox so the due chip can sit beside the title and the toggle wraps below
- Tests: none in this commit; T8, T9, T11 and T12 drive the dialog through Today (increment 5)
- Review focus: `save` awaits the store and closes only on an answer; an `ApiError` with `fields.minutes` shows the translated range text by the field, never the API text (VUE-5)
- Deviation from the plan: none

## Increment 4: plan step "5. Texts"

- Commit: `8927f28` feat(today): add the room check-off texts
- Changes: `web/src/i18n/locales/today/en.json`, `ro.json`: `today.room.*` as in the plan's table
- Decisions: none
- Tests: existing `locales.spec.js` checks the same keys in both languages
- Review focus: none
- Deviation from the plan: committed before step 4, so Today's tests run with the texts in place; no impact

## Increment 5: plan step "4. Today"

- Commit: `3f8f660` feat(today): check off a whole room from Today
- Changes: `web/src/views/TodayView.vue`: "Check off a room" button in the loaded branch, `RoomCheckoffDialog`, room notice via `roomNotice`, `showNotice` shared by both notices, `undoable` hides Undo for an answer without completions, `onUndo` calls `undoAll` or `undo`
- Decisions: `notice` branches on `done.room` before destructuring `completion` (critique suggestion 2); `showNotice` now also serves the existing single-chore path (same three statements as before)
- Tests: T8 empty plan → dialog, chores GET only on opening, both rooms offered, 5 Kitchen rows (2 assigned to another member), 2 due ticked as Done, Romanian texts, each checkbox's label tied to its input and each toggle named after its chore, Save disabled after unticking all, a newly ticked row starts Done; T9 body with one Skip and `minutes: 45`, dialog closes, plan GET again, counts in the snackbar; T10 Undo → two DELETEs, then the plan GET; T11 500 keeps the dialog open with its ticks and `room-error`, a 400 `fields.minutes` shows the translated text by the field, `601` sends no POST; T12 chores load error with Retry that loads again
- Review focus: a closed Vuetify dialog stays in the DOM, so T9/T11 check `.v-overlay--active` instead of the rows
- Deviation from the plan: the user accepted the size (see below) instead of the plan's fallback (Undo all to a follow-up), which would have dropped R9 and still left about 345 lines

## Increment 6: fix FAIL-1 (test report round 1), invisible checkbox

- Commit: `678b39b` fix(today): draw the room check-off checkboxes with inline SVG
- Changes: `web/src/svgIcon.js`: new, `svgIcon(path)` moved out of `AppNavigation.vue` unchanged; `AppNavigation.vue`: imports it (no behavior change); `RoomCheckoffDialog.vue`: `true-icon`/`false-icon` from two SVG paths (a box, the box with a tick), `color="primary"`
- Decisions: the icons are set on this checkbox only, not as global Vuetify aliases, so the fix stays inside the task; the missing `v-select` arrow app-wide is the test report's known issue, left to task-doc-updates. Moving the helper avoids a second copy of it (D32 pattern)
- Tests: new `TodayView.spec.js` test after T8: each Kitchen row's checkbox holds one SVG path, with the tick on the two due rows only (the font-icon `<i>` before the fix had no SVG)
- Review focus: the tick follows `model-value`, so ticked and unticked rows now differ by more than the toggle; the 44 px rule is unchanged
- Deviation from the plan: two more production files (`svgIcon.js` new, `AppNavigation.vue` refactored; 8 in total); about +12 net code lines

## Size

- Round 2: +20 lines (`svgIcon.js`), +10 dialog, −15 net in `AppNavigation.vue`; 8 production files in total.
- 372 changed production code lines in 4 code files (`RoomCheckoffDialog.vue` 222, `roomCheckoff.js` 58, `plan.js` 46, `TodayView.vue` 46, counted from `git diff --stat` as for today-ui), plus 34 JSON lines; 6 production files; no dependency. Over the "about 300" budget (plan estimate ~290); accepted by the user on 2026-12-07.
- VUE-1: `RoomCheckoffDialog.vue` is 222 lines and `TodayView.vue` 212, slightly over "about 200"; left as is.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | round 2: 174 passed, 0 failed (round 1: 173) |
| test: `npm --prefix api test` | 143 passed, 0 failed (no API change) |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built, with Vite's chunk size warning |

One full web run after increment 2 reported 1 failed of 168; the failing test was not captured. Four later full runs passed, so it is an unidentified intermittent failure.

## Notes for testing

- Start the emulators, the API and the web app (`AGENTS.md`), with a household that has chores in at least two rooms, some due today or overdue.
- At 360 px: every control in the dialog is at least 44 px high (the checkbox relies on the scoped `--v-selection-control-size` rule), nothing scrolls sideways, the Done/Skip toggle wraps under the title.
- Round 2: every row shows a box, with a tick when ticked (FAIL-1); the navigation icons look as before.
- An all-already-recorded save (every ticked chore already done today) shows the notice with 0 counts and no Undo button.
- Critique suggestion 3 concerns `plan.md` only and is not a development change.
