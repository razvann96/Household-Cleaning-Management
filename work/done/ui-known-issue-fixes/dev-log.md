---
task: ui-known-issue-fixes
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: ui-known-issue-fixes

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. One-day away period"

- Commit: `4fbae0c` fix(away): accept one picked day as a one-day period
- Changes: `web/src/awayPeriod.js`: `checkRange` refuses only an empty (or non-array) model; the `endsOf` comment says one Date gives `from` = `to`
- Decisions: the `incomplete` message text ("Pick the first and the last day.") is unchanged; it now shows only for an empty field, where it still reads correctly
- Tests: T1 (`awayPeriod.spec.js`): `checkRange([])` is `incomplete`, `checkRange([D])` is null (replaces the one-date `incomplete` line); new case `rangeBody([D])` is `{ from: D, to: D }`. T2 (`AwayPeriodSettings.spec.js`): one picked day, Save: one `PATCH /me` with `away: { from: D, to: D }` and "Saved.". T3: empty field, Save: no request, `incomplete` text in the field. `pick(wrapper, ...days)` now takes one or more days
- Review focus: one Date still passes through the API's other checks (`tooLong`, `ended`, `tooFar`) with `from` = `to`
- Deviation from the plan: T2 and T3 are committed with Step 1 (they test R1, R2), not with Step 2

## Increment 2: plan step "2. Hint"

- Commit: `6dc5918` feat(away): explain one click and two clicks under the away field
- Changes: `AwayPeriodSettings.vue`: `:hint` and `persistent-hint` on the `v-date-input`; `away/en.json`, `away/ro.json`: `away.settings.rangeHint`, the plan's texts
- Decisions: none
- Tests: T4: the hint text shows in the field in English and in Romanian
- Review focus: an error message replaces the hint while shown (Vuetify's messages slot)
- Deviation from the plan: none

## Increment 3: plan step "3. Nested Rooms routes"

- Commit: `5b3f085` fix(router): mark the Rooms link as current on a Room page
- Changes: `web/src/router/index.js`: `/rooms` is a component-less parent with `meta: { requiresAuth: true }` and two children, `""` (`rooms`) and `:roomId` (`room`); names, paths and lazy components kept
- Decisions: none
- Tests: T5 (`App.spec.js`): `["/rooms/a", rooms]` added to the sidebar aria-current `it.each`; new phone case on `/rooms/a`: only Rooms in `bottom-nav` has `aria-current="page"`. Both fail on the old route table (checked)
- Review focus: `authGuard` reads the merged `to.meta` (VUE-4); grep finds no other reader of `route.matched` or of `routes` as a flat list
- Deviation from the plan: none

## Increment 4: plan step "4. Dialog event"

- Commit: `e0325ed` feat(chores): emit deleted from the chore delete dialog after a delete
- Changes: `ChoreDeleteDialog.vue`: `deleted` added to `defineEmits`; `confirm()` calls `close()` then `emit("deleted")` after a successful `chores.remove` (a 404 counts as success, as in the store)
- Decisions: none
- Tests: T8 (`RoomView.spec.js`): the existing Cancel and 500 tests also check that `ChoreDeleteDialog` emitted no `deleted`
- Review focus: the order close, then emit (see the comment): the focus trap pulls the focus back only while the dialog is active
- Deviation from the plan: none

## Increment 5: plan step "5. Row focus handle"

- Commit: `e87de50` feat(chores): let a chore row focus its actions menu button
- Changes: `ChoreRow.vue`: `ref="actionsMenu"` on the `v-menu`; `defineExpose({ focusMenu })` focuses the menu's `activatorEl`
- Decisions: none
- Tests: none of its own; T6 checks it through `RoomChores`. The existing `ChoreRow.spec.js` passes
- Review focus: `activatorEl` is forwarded by `VMenu` from `VOverlay` (`forwardRefs`); the overview row has no menu, so `focusMenu` does nothing there
- Deviation from the plan: the ref is named `actionsMenu`, not `menu`: the activator slot already names its props `menu`, and the same name for two things in one template is confusing. No impact

## Increment 6: plan step "6. Focus after delete"

- Commit: `c43ceff` fix(chores): move the focus to a neighbour after a chore delete
- Changes: `RoomChores.vue`: `props` binding; a `Map` of row instances by chore id, filled by a function ref; `ref="addButton"` on Add chore; `openDelete` remembers the row's index; `focusAfterDelete` (after `nextTick`) focuses the row now at that index, else the one before, else Add chore; `@deleted="focusAfterDelete"` on the dialog
- Decisions: none
- Tests: T6: three chores, delete the middle one: the focus is on the next row's ⋮ (Mop the floor); then delete the last: the focus is on the remaining row's ⋮. T7: only chore deleted: the focus is on `add-chore`. Both fail without this commit (checked)
- Review focus: the index is taken when the dialog opens, so a chore added or removed by another member while the dialog is open may shift the target by one row (still a row of this room, or Add chore)
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 263 passed, 0 failed; web 513 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built |

## Notes for testing

- Start the emulators, the API and the web app as in `README.md`; sign in and open a room with at least three chores.
- jsdom has no animation frames, so the tests prove the focus target, not its timing against Vuetify's focus trap: in a real browser, delete a chore with the keyboard (Tab to ⋮, Enter, Delete, Tab to Delete, Enter) and check that the focus ring lands on the neighbour's ⋮, and on Add chore after the last chore.
- Away (Settings): one click on a day, close the picker, Save: the period shows that day twice ("D – D"); the hint shows under the field in both languages.
- On 360 px and on desktop, open a Room: Rooms is the current link (bold, primary colour).
