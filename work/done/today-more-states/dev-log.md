---
task: today-more-states
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: today-more-states

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `planActions.js`"

- Commit: `8c8bd97` feat(today): map plan actions to completion bodies and notices
- Changes: `web/src/planActions.js`: new pure module: `POSTPONE_PRESETS`, `MAX_POSTPONE_DAYS`, `postponeRange`, `completionBody`, `formatDay`, `noticeOf`
- Decisions: `formatDay` is exported (the view test compares the RO day with it instead of hard-coding the engine's RO short format)
- Tests: T1 (`planActions.spec.js`): the body of all five actions for 2026-12-07 (`on: "2026-12-06"`, `until` passed through); `postponeRange("2026-12-31")` gives `2027-01-01` … `2027-01-30`; `noticeOf("skipped", undefined, "en")` has empty params, and a postpone notice names "Thu, Dec 10"
- Review focus: `formatDay` uses `timeZone: "UTC"` on `${day}T00:00:00Z`, so the shown day never shifts with the browser zone (D99)
- Deviation from the plan: none

## Increment 2: plan step "2. `PlanRow.vue`"

- Commit: `f7b88ae` feat(today): add the actions menu to plan rows
- Changes: `web/src/components/PlanRow.vue`: ⋮ `v-menu` after Done (44 × 44, `aria-label` from `rooms.chore.actionsLabel`, `:disabled="pending"`), four items from a local `ACTIONS` array, emits `record(action)`; `web/src/i18n/locales/today/{ro,en}.json`: `today.actions.*`
- Decisions: `ACTIONS` is an array of action names; the label key is derived (`today.actions.<action>`), so no `{ action, key }` pairs are needed
- Tests: none in this commit (the menu is tested through the view, T2, Increment 5)
- Review focus: the menu activator copies `ChoreRow.vue` (D96); RO labels "Făcută parțial", "Sari peste", "Amână…", "Am făcut-o ieri"
- Deviation from the plan: Step 6's translations are split over the steps that use them (here `today.actions.*`), so every commit has the same keys in both files (VUE-5) and the tests pass after every commit (GIT-3); no change to the result

## Increment 3: plan step "3. `PostponeDialog.vue`"

- Commit: `19939b8` feat(today): add the postpone dialog
- Changes: `web/src/components/PostponeDialog.vue`: new dialog (presets, `type="date"` field with `min`/`max`, Cancel, Postpone), emits `postpone(until)`; `web/src/i18n/locales/today/{ro,en}.json`: `today.postpone.*`
- Decisions: the `day` prop defaults to `null` (the view passes `plan.plan?.day`); the field label is "Another day" / "Altă zi"; no focus handling on open (the dialog has no destructive action, unlike `ChoreDeleteDialog`)
- Tests: none in this commit (T5, T6, T9 through the view, Increment 5)
- Review focus: `range` is `null` until `day` is a day key, and presets and confirm are disabled then; `confirm()` checks `isDay` and the range with string comparison of day keys (DATA-9) and sends nothing outside it
- Deviation from the plan: translations as in Increment 2

## Increment 4: plan step "4. `plan.js`"

- Commit: `a63eacc` feat(today): let the plan store send any completion body
- Changes: `web/src/stores/plan.js`: `complete(chore, body = { status: "done" })` posts `body`
- Decisions: none
- Tests: T10: the existing `plan.spec.js` tests pass unchanged (default body)
- Review focus: pending guard, drop, refresh and the 409 refresh are untouched
- Deviation from the plan: none

## Increment 5: plan steps "5. `TodayView.vue`" and "6. Translations"

- Commit: `a2873d9` feat(today): record partly done, skip, postpone and yesterday from today
- Changes: `web/src/views/TodayView.vue`: `onDone` replaced by `onRecord(chore, action, until)` and `onAction`; `done` is `{ completion, action, until }`; a computed `notice` for the snackbar; 409 key by action; `PostponeDialog` mounted next to the snackbar; `onUndo` passes `done.value.completion`; `web/src/i18n/locales/today/{ro,en}.json`: `today.completed` → `today.notice.done`, `today.alreadyDone` → `today.alreadyRecorded.{today,yesterday}`, `today.notice.*`, EN `today.error.complete` made neutral; `web/src/views/__tests__/TodayView.spec.js`: new tests, one renamed key
- Decisions: `notice` is a computed string in the view (returns `""` before the first completion); `TodayView.vue` is 169 lines, so the snackbar stays in the view (VUE-1)
- Tests: T2 a plan row and a later row open a ⋮ with the four RO items, `aria-label` "Acțiuni pentru <title>" (`rooms.chore.actionsLabel`); T3 Skip: one POST `{ status: "skipped" }`, the row leaves, a second GET, the RO "sărită" notice; T4 Partly done: POST `{ status: "partial" }` only; T5 Postpone → In 3 days: `until: "2026-12-10"`, the notice names the day, Undo DELETEs `c1--2026-12-07` and refetches; T6 a picked `2027-01-07`: no POST, the range error shows; T7 Did it yesterday: `{ status: "done", on: "2026-12-06" }`, a 409 shows `alreadyRecorded.yesterday` and refetches; T8 a pending Skip disables Done and ⋮, a Done tap sends no second POST; T9 EN menu items, presets and "Wipe the hob postponed to Tue, Dec 8"; T10 the existing 409 test now expects `alreadyRecorded.today`
- Review focus: `onRecord` reads `plan.plan.day` (the plan is loaded whenever a row is shown); the dialog's `postpone` uses `postponing`, which stays set after close; the tests read the newest `.v-overlay--active`, because a closed menu stays in the DOM
- Deviation from the plan: Steps 5 and 6 in one commit: the key renames break the existing tests without the view change and vice versa (GIT-3)

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 161 passed, 0 failed (22 files) |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built (the existing chunk-size warning only) |

The API is untouched, so its suite was not run (rule 8).

Size (`git diff main --stat`, production code without tests): 300 changed lines (281 added, 19 deleted) in 7 files, against the plan's about 230; at the budget's about 300, no new dependency. Growth: `PostponeDialog.vue` 103 (plan ~95), `TodayView.vue` 56 (~40), the locale files 60 (~50), `PlanRow.vue` 32, `planActions.js` 44, `plan.js` 5.

## Notes for testing

- Start the emulators, the API and the web app (`README.md`); sign in and have chores due today, one with a later due day for "If you have more time".
- Each row has ⋮ next to Done: Partly done, Skip, Postpone…, Did it yesterday. Postpone opens a dialog with Tomorrow, In 3 days, Next week and a date field (tomorrow … +30 days).
- After each action: the row leaves, the snackbar names the action, Undo restores it. A second action on the same chore the same day answers 409 ("already recorded today"); "Did it yesterday" when yesterday already has a completion shows the "yesterday" text.
- Check the row at 360 px (KI-today-ui-1): one more 44 px button per row; record it in `KNOWN_ISSUES.md` if worse.
