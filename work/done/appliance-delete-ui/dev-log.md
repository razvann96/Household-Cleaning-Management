---
task: appliance-delete-ui
artifact: dev-log
plan_version: 1
round: 2                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: appliance-delete-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Chores store: `dropAppliance`"

- Commit: `45c5726` feat(web): drop a room's appliance chores in the chores store
- Changes: `web/src/stores/chores.js`: `dropAppliance(roomId, type)` filters out the chores of that room whose `appliance?.type` matches; returned from the store
- Decisions: none
- Tests: none alone; T1 (increment 2) and T3 (increment 5) cover it
- Review focus: the match needs both the room ID and the type; a chore with `appliance: null` never matches
- Deviation from the plan: none

## Increment 2: plan step "2. Rooms store: `removeAppliance`"

- Commit: `2cf989e` feat(web): delete a room's appliance in the rooms store
- Changes: `web/src/stores/rooms.js`: `removeAppliance(roomId, type, { cascade })`: DELETE (with `?cascade=true` only when asked), then the room rebuilt without the appliance (a `map`), then `chores.dropAppliance`; `web/src/stores/__tests__/rooms.spec.js`: T1
- Decisions: none
- Tests: T1 DELETE path with `?cascade=true`; the kitchen loses its fridge, room `b` keeps its own; chores left are `c2` (other room's fridge) and `c3` (no appliance)
- Review focus: nothing changes before `del` resolves (R6); the `map` cannot throw if the room left the store meanwhile
- Deviation from the plan: none

## Increment 3: plan step "3. Locale keys"

- Commit: `ccab882` feat(web): add the appliance delete translations
- Changes: `web/src/i18n/locales/rooms/en.json`, `ro.json`: `rooms.appliances.delete.{title,message,confirm,error}`, texts as in the plan
- Decisions: none
- Tests: `locales.spec.js` (existing) keeps the ro/en keys equal
- Review focus: Romanian plural forms (TD-rooms-chores-views-F2 applies: no "de" for 20+)
- Deviation from the plan: none

## Increment 4: plan step "4. `ApplianceDeleteDialog.vue`"

- Commit: `10846a8` feat(web): add the appliance delete dialog
- Changes: `web/src/components/ApplianceDeleteDialog.vue`: new, 107 lines, `RoomDeleteDialog` without router and `deleting`; props `room`, `appliance` (default `null`), `label`; count of the room's chores with that appliance type; `confirm()` as in the plan
- Decisions: none
- Tests: none alone; T3–T5 test it through RoomView
- Review focus: `cascade` fixed from the shown count before the request; 409 without cascade reloads the chores and sets the error only if the reload fails; every other error shows one key; `pending` guard
- Deviation from the plan: none

## Increment 5: plan step "5. `RoomView.vue`"

- Commit: `503c209` feat(web): delete a room's appliance from its page
- Changes: `web/src/views/RoomView.vue`: import, `deleteApplianceOpen`, `toDelete`, `openDelete`, Delete `v-list-item` (44 px, `delete-appliance`) after Rename, the always-mounted `ApplianceDeleteDialog` under `v-if="room"`, the dialogs comment updated; `web/src/views/__tests__/RoomView.spec.js`: T2–T5, helpers `openDelete`, `deleteDialogOpen`
- Decisions: T3 checks "the type is offered again" through `ApplianceFormDialog`'s `types` prop (critique suggestion), not by opening the select
- Tests: T2 the chip menu shows Rename and Delete (existing test extended and renamed); T3 fridge with 2 chores: title "Delete Fridge?", button "Delete appliance and 2 chores", DELETE with `?cascade=true`, dialog closed, chip and both fridge chores gone, `fridge` back in the add dialog's types; T4 count 0, DELETE answers 409, reload returns a fridge chore: one DELETE without cascade, dialog open with "Delete appliance and 1 chore", chip still there; T5 DELETE answers 404: translated error, dialog open, room equals `ROOM`, chores unchanged
- Review focus: `toDelete` is not cleared on close (title kept during the leave transition); `RoomView.vue` is now 204 lines, just past VUE-1's "about 200": a split is outside this plan
- Deviation from the plan: T3 does not check the focus on Cancel: in jsdom the focus never reached Cancel (`document.activeElement` stayed the page root for 1 s; the cause, `after-enter` not firing or transitions stubbed by the test utils, was not investigated). As the plan allows, the assertion is dropped, with a comment in the test; task-testing checks the focus by hand

## Increment 6: plan step "6. `ApplianceFormDialog.vue` (R7)"

- Commit: `c084c13` fix(web): keep the offered appliance types while the add dialog is open
- Changes: `web/src/components/ApplianceFormDialog.vue`: `offered` ref set from `props.types` in the open watch; `typeItems` maps `offered`; `types` prop comment says it is read on open; `web/src/views/__tests__/RoomView.spec.js`: T6
- Decisions: T6 is a new test rather than an extension of the add test (critique suggestion): it holds the second chores GET pending, which the add test does not
- Tests: T6 add a dishwasher with the chores reload pending: the select's selection text is "Dishwasher". Failed before the fix with `dishwasher`, passes after
- Review focus: the watch runs before the render (flush `pre`), so the first open already has the items
- Deviation from the plan: none

## Increment 7: fix "F1" (test report round 1)

- Commit: `6a0e16f` test(web): give the lazy rooms page time to load after sign-in
- Changes: `web/src/views/__tests__/SignInView.spec.js`: "lands on the asked-for page after a successful sign-in": `vi.waitFor` gets `{ timeout: 10000 }`, the test a 15 s timeout; comment explains the cold-start import
- Decisions: the test timeout is raised too, since Vitest's 5 s default would cut a 10 s wait; no production code changes (the failure is the test's 1 s default wait, not the redirect)
- Tests: the changed test passes; whole web suite 109 passed
- Review focus: only the timeouts change; the assertion is the same
- Deviation from the plan: outside the plan, by the user's decision recorded in the test report (F1 fails on `main` too)

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 109 passed, 0 failed (round 2) |
| lint: `npm --prefix web run lint` | no problems (round 2) |
| build: `npm --prefix web run build` | built (existing chunk-size warning); not rerun in round 2, only a test file changed |

The API is untouched; `npm --prefix api test` was not run (the plan runs it once before the push). The very first web run of the session had 2 failures that did not repeat in 6 later runs with or without changes; probably a timeout on a cold start, details not captured.

## Notes for testing

- Start the API and the web app (`AGENTS.md`, start), sign in, open a room with appliances.
- Check by hand that Cancel has the focus when the delete dialog opens (not covered by T3, see increment 5).
- R5: open the delete dialog of an appliance with no chores, add a chore for it elsewhere (another tab or the API), then confirm: the dialog should show the new count.
- R7: add an appliance on a slow network: the type select keeps the translated name until the dialog closes.
