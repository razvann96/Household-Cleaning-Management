---
task: chores-crud-ui
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: chores-crud-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

The user asked to apply the critique's five suggestions (S1–S5 below); each is recorded in the increment it touches.

| ID | Suggestion | Increment |
| --- | --- | --- |
| S1 | `newChoreBody` trims the title | 1 |
| S2 | days checked only when "every N days" is selected; `fields.recurrence` mapped to the days field only then | 1, 5 |
| S3 | `update` replaces the chore in place before the stable sort | 2 |
| S4 | move logic into `choreForm.js` if the dialog passes ~200 lines | 5 (not needed: 183 lines) |
| S5 | T9 split into two tests | 6 |

## Increment 1: plan step "1. Helper `web/src/choreForm.js`"

- Commit: `6ae3c76` feat(chores-crud-ui): add the chore form helper with the API's checks
- Changes: `web/src/choreForm.js`: new; `ERROR`, `toForm`, `checkForm`, `newChoreBody`, `choreChanges`, `apiFieldErrors`
- Decisions: `choreChanges` compares each field directly instead of building `newChoreBody` first (no `chore.room.id` needed, same result). `apiFieldErrors(fields, form)` holds the dialog's API-field mapping as a pure function, so the dialog stays small and the mapping is unit-tested.
- Tests: T1 `choreForm.spec.js`: title, days, minutes errors for `"  "`, `"0"`, `"241"`, `""`; unknown assignee; valid gives `{}`; plus "ignores the hidden days field of a one-off chore" (S2). T2: `newChoreBody` has exactly the five fields, title trimmed (S1), `assignee: null`; `choreChanges` gives `{ minutes }`, `{}` for a trailing space (S1), no `recurrence` for a fixed chore. Plus `apiFieldErrors`: recurrence → days only while elastic (S2), `roomId` → `{}`.
- Review focus: `inRange` (empty text, fractions, strings); the `everyDays` comparison in `choreChanges` for once → once (both `undefined`, no change).
- Deviation from the plan: S1, S2 and `apiFieldErrors` (plan put the mapping in the dialog); impact: +~25 lines in the helper, -~5 in the dialog.

## Increment 2: plan step "2. Stores"

- Commit: `6212493` feat(chores-crud-ui): add chore create and update to the stores
- Changes: `web/src/stores/chores.js`: `members` (from `load`, cleared in `reset`), `choresPath`, `dueOrder`, `place`, `create`, `update`; `web/src/stores/rooms.js`: `countChores(roomId, delta)`
- Decisions: `dueOrder` and `choresPath` live at module level (pure, no store state).
- Tests: T3 `chores.spec.js`: `create` posts, places the chore by `nextDueAt` (never-due last), bumps `choreCount`; `update` patches and moves the chore to its new position. New: "update keeps a chore whose due date did not change in its place among equal dates" (S3).
- Review focus: the import cycle `chores.js` ↔ `rooms.js` (each store used only inside actions); `place` maps when the id is known, else appends (S3).
- Deviation from the plan: S3, `place` replaces in place instead of filter + append; impact: an edit with an unchanged due date keeps the row's position.

## Increment 3: plan step "6. Locales" (moved before step 3)

- Commit: `04ffe39` feat(chores-crud-ui): add the chore form texts in Romanian and English
- Changes: `web/src/i18n/locales/rooms/{en,ro}.json`: `rooms.chore.{once, fixed, edit, editLabel, add}` and `rooms.chore.form.*`, same keys in both (VUE-5)
- Decisions: one extra key `rooms.chore.form.repeat` ("Repeat" / "Repetare"): the toggle group's `aria-label` and the prefix of the read-only fixed text.
- Tests: none of its own; used by T10 and T4–T9b.
- Review focus: Romanian wording.
- Deviation from the plan: order; step 3's test T10 reads "One-off" and "On fixed days", so the keys must exist first (tests pass after every commit, GIT-3). Impact: none on the result.

## Increment 4: plan step "3. `ChoreRow.vue`"

- Commit: `e8d0559` feat(chores-crud-ui): show every repeat type and an edit action in a chore row
- Changes: `web/src/components/ChoreRow.vue`: once and fixed repeat texts (R8), stale comment replaced (TD-rooms-chores-views-3), Edit button (44 px, `aria-label` with the title, `edit-chore`) emitting `edit` (R4)
- Decisions: a `v-spacer` puts Edit at the end of the title line.
- Tests: T10 `ChoreRow.spec.js`: "shows the repeat of a one-off and of a fixed-rule chore" replaces "shows no recurrence text for a recurrence that is not elastic", whose requirement R8 changes (TEST-7, as planned).
- Review focus: none special.
- Deviation from the plan: none.

## Increment 5: plan step "4. `ChoreFormDialog.vue`"

- Commit: `b1fc175` feat(chores-crud-ui): add the chore add and edit dialog
- Changes: `web/src/components/ChoreFormDialog.vue`: new; add/edit dialog with title, repeat toggle and days (or the read-only fixed text), minutes, assignee select; reset on open, `pending` guard, field and general messages
- Decisions: the API-field mapping calls `apiFieldErrors` (increment 1), so a `fields.recurrence` on a one-off or fixed form shows the general message (S2). 183 lines after Prettier, under VUE-1's ~200, so S4 needed no further move.
- Tests: none in this commit; the dialog is mounted only from `RoomChores` (increment 6), whose T4–T9b test it.
- Review focus: `submit` order (pending guard → checks → empty edit closes → request); the error branch resets `errors` from the API answer.
- Deviation from the plan: none beyond increment 1's.

## Increment 6: plan step "5. `RoomChores.vue` and `RoomView.vue`"

- Commit: `ecb0e7f` feat(chores-crud-ui): add and edit chores from the room page
- Changes: `web/src/components/RoomChores.vue`: new; heading, rows with `@edit`, empty text, Add chore (44 px, shown with and without chores), always-mounted dialog; `web/src/views/RoomView.vue`: the chores section replaced by `<RoomChores :room="room" />`, 204 → 195 lines (R9)
- Decisions: none.
- Tests: `RoomView.spec.js` `mockApi` answers `members`. T4: Add chore in an empty room opens 7 days, 15 min, Shared pool (the `null` item shows as selected, so no sentinel); items are pool then Ana. T5: one POST with the five fields, dialog closed, row with badge, `choreCount` 1 → 2, no reload. T6: empty title → message, no POST. T7: Edit prefills, PATCH `{ minutes }`, row shows 20 min and the answered badge; Save without change sends nothing. T8: fixed chore read-only, PATCH `{ title }`. T9a: POST 409 → general message, dialog open, list and count unchanged. T9b: PATCH 400 `fields.minutes` → translated minutes message, no developer text (S5).
- Review focus: the dialog sits inside RoomView's `v-else` branch (plan Risks); the select in T4 is found inside `ChoreFormDialog`, apart from the appliance dialog's.
- Deviation from the plan: S5 (T9 split into two tests).

## Size

`git diff --numstat main -- web/src` without tests and JSON: 429 added, 13 removed lines; about 420 after the 9 lines moved from `RoomView.vue`, about 400 without blank and comment lines. Plan: ~360 (accepted by the user); critique's upper estimate ~390. Larger than planned: `choreForm.js` 122 lines against ~70 (`apiFieldErrors`, S1–S2, Prettier wrapping, comments), `chores.js` +48 against +40 (S3), `ChoreFormDialog.vue` 183 against ~175. Locales: +26 lines each. 9 files, no new dependency. The user accepted this size on 2026-12-07, without trimming or a split.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API: 143 passed, 0 failed; web: 123 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built (the existing chunk-size warning only) |

## Notes for testing

- Start the emulators, the API and the web app (`README.md`); sign in, open a room.
- "Add chore" is under the room's chores, also when it has none. Each row has "Edit".
- Seeded fixed-rule chores (if any) show "On fixed days" and a read-only repeat in the dialog.
- Assignee names come from the household's members; a departed member (not reachable before `household-invites`) would show as a raw uid.
