---
task: appliances-crud-ui
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: appliances-crud-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Chores store"

- Commit: `949a78b` feat(web): rename a room's appliance in the chores store
- Changes: `web/src/stores/chores.js`: `renameAppliance(roomId, type, name)` maps the room's chores whose `appliance.type` matches to a copy with the new name; returned from the store
- Decisions: none
- Tests: none alone; T2 (increment 2) and T6 (increment 5) cover it
- Review focus: the match needs both the room ID and the type (the same type can be in two rooms)
- Deviation from the plan: none

## Increment 2: plan step "2. Rooms store"

- Commit: `dd4855c` feat(web): add and rename a room's appliances in the rooms store
- Changes: `web/src/stores/rooms.js`: `appliancesPath`, `replaceRoom` (now also used by `rename`), `addAppliance` (POST, replace, `await chores.load()`), `renameAppliance` (PATCH, replace, chores' copies with the stored name); `web/src/stores/__tests__/rooms.spec.js`: T1, T2 with their own `{ type, name }` fixture
- Decisions: none
- Tests: T1 POST path and body, room replaced, chores reloaded from `GET .../chores`; T2 PATCH path and body, room replaced, only the kitchen's fridge chore renamed (another room's fridge chore and a chore without appliance unchanged)
- Review focus: nothing changes before the request resolves (R7); `renameAppliance` assumes the answer holds the appliance (the API always returns it)
- Deviation from the plan: none

## Increment 3: plan step "3. ApplianceFormDialog.vue"

- Commit: `c3efbfd` feat(web): add the appliance form dialog
- Changes: `web/src/components/ApplianceFormDialog.vue`: new, 153 lines, modelled on `RoomFormDialog`: type select (add only, from `types`), `pickType` suggestion, name check 1–60, `fields.name` → translated message, other errors → `rooms.appliances.form.error`
- Decisions: `types` default is a factory (`() => []`), as Vue requires for array props
- Tests: none alone; T4–T9 test it through RoomView
- Review focus: `pending` guard against a double submit by Enter; the error branches in `submit`
- Deviation from the plan: none

## Increment 4: plan step "5. Translations"

- Commit: `2b8def8` feat(web): add the appliance form translations
- Changes: `web/src/i18n/locales/rooms/en.json`, `ro.json`: `rooms.appliances.add` and `rooms.appliances.form.{addTitle,renameTitle,type,name,error}`
- Decisions: none
- Tests: existing `locales.spec` checks the keys match in both languages
- Review focus: the Romanian texts
- Deviation from the plan: committed before step 4, so the RoomView tests of increment 5 see the texts; no impact on the code

## Increment 5: plan step "4. RoomView"

- Commit: `0e432d0` feat(web): add and rename a room's appliances from its page
- Changes: `web/src/views/RoomView.vue` (180 lines): `freeTypes`, `openForm`, each chip is the activator of a `v-menu` with Rename, "Add appliance" button after the chips (disabled with no free type), `noAppliances` kept above the row, `ApplianceFormDialog` inside `<template v-if="room">` next to the room dialogs, scoped 44 px chip height; `web/src/views/__tests__/RoomView.spec.js`: imports `post`, `VSelect`, `ApplianceFormDialog`, the catalog; T3–T9
- Decisions: the button row has `align-center` so the chips and the 44 px button line up; T4 also checks the rooms are not reloaded (only the chores)
- Tests: T3 chip menu shows Rename; room without appliances shows `noAppliances` and an enabled button; T4 13 types offered (no fridge, oven), dishwasher prefills "Dishwasher", trimmed POST body with `locale: "en"`, new chip and reloaded chore shown, dialog closed; T5 all 15 types → button disabled; T6 rename prefilled "Fridge", PATCH, chip and the fridge chore's `appliance.name` updated; T7 name of spaces → message, no PATCH; T8 400 `fields.name` → translated message, no developer text; T9 POST 409 → general error in the open dialog, room unchanged
- Review focus: the dialog's placement outside the state branches (an add's chores reload switches the page to loading while the dialog submits; T4 checks it closes); the chip as menu activator (keyboard checked manually in task-testing)
- Deviation from the plan: none; RoomView stays under 200 lines, so no `RoomAppliances.vue`

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 104 passed, 0 failed (18 files) |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built (the existing chunk-size warning only) |

The API is unchanged; its suite did not run.

## Notes for testing

- Start the emulators, the API and the web app (`AGENTS.md`, start); sign in, open a room.
- Add: "Add appliance" → pick a type (the name fills in) → Save; the chip and the type's catalog chores appear. With all 15 types the button is disabled.
- Rename: click a chip → Rename → the field shows the shown name → Save; the chip and the room's chores of that appliance show the new name.
- Manual checks from the plan: the chip menu by keyboard (Enter opens it, arrows move); the 360 px layout of the chips, the button and the dialog.
- Watch the type select during an add: the room is replaced before the chores reload, so the picked type leaves the select's items while the dialog is still open; the select may briefly show the raw key (`dishwasher`). Not visible in jsdom.
- No Delete in the chip menu yet: appliance-delete-ui adds it.
