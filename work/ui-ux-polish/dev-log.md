---
task: ui-ux-polish
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: ui-ux-polish

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Dependency"

- Commit: `975c143` chore(web): add @mdi/js for the content icons
- Changes: `web/package.json`, `web/package-lock.json`: `@mdi/js` `^7.4.47` in `dependencies`
- Decisions: none
- Tests: none (no code)
- Review focus: the only new runtime dependency of the task
- Deviation from the plan: none

## Increment 2: plan step "2. Global icon set"

- Commit: `aa0d685` fix(web): draw vuetify's built-in icons with the mdi-svg set
- Changes: `web/src/plugins/vuetify.js`: `icons: { defaultSet: "mdi", aliases, sets: { mdi } }` from `vuetify/iconsets/mdi-svg`
- Decisions: none
- Tests: T2 lands with increment 3 (same spec file); checked that T2 fails with the previous `vuetify.js` and passes with this one
- Review focus: every Vuetify icon now resolves through this set; all 37 spec files still pass (T8), incl. `TodayView.spec.js` check-off checkbox and `App.spec.js` navigation (component icons bypass the default set)
- Deviation from the plan: none

## Increment 3: plan step "3. `web/src/icons.js`"

- Commit: `3897e99` feat(web): map room types, appliances and actions to icons
- Changes: `web/src/icons.js`: `ROOM_ICONS`, `APPLIANCE_ICONS`, `ACTION_ICONS`, `UI_ICONS`, `DUE_ICONS`, `iconOf(kind, key)`; `web/src/__tests__/icons.spec.js`: new
- Decisions: none; names and keys exactly as in the plan table
- Tests: T1: each catalog key of the three kinds gets its own icon, `vacuum` → `mdiVacuumOutline`, `null`/`undefined`/`"custom"`/`"constructor"` → the kind's fallback; T2: a `v-select` mounted with `createAppVuetify()` draws `aliases.dropdown` (without `svg:`) as an `svg path`
- Review focus: `Object.hasOwn` guard against prototype keys
- Deviation from the plan: none

## Increment 4: plan step "4. `BasePage` icon"

- Commit: `02e79f0` feat(web): let a page show an icon before its title
- Changes: `web/src/components/BasePage.vue`: optional `icon` prop, `v-icon` (32 px) before the title in a flex `h1`
- Decisions: none
- Tests: covered by T4 (`h1 svg path`, `h1` text unchanged)
- Review focus: the `h1` text stays the title only (the icon is `aria-hidden`)
- Deviation from the plan: none

## Increment 5: plan step "5. `BaseState`"

- Commit: `3d20daa` feat(web): show a large icon in the empty and error states
- Changes: `web/src/components/BaseState.vue`: centred column layout; spinner 48 px; `empty`/`error` show `UI_ICONS[type]` at 48 px (`data-testid="state-icon"`)
- Decisions: loading keeps the indeterminate spinner as its icon (a static icon would read as frozen), as the plan and the critique accept; the comment saying so sits in the script, because a template comment before the root made the root a fragment and dropped the `role` attribute
- Tests: T7: `empty` and `error` show their icon path with `aria-hidden="true"` and `wrapper.text()` stays the message; `loading` shows the spinner and no state icon (size not asserted, per the critique)
- Review focus: the single root element (`role` on the wrapper) is preserved
- Deviation from the plan: none

## Increment 6: plan steps "6. `RoomsView`" and "9. Texts"

- Commit: `594fe9c` feat(web): show room icons and overdue and due-today counts on the room cards
- Changes: `web/src/views/RoomsView.vue`: Add room icon, room-type icon in the card title, `needOf` + `needs` computed (keyed by room ID, empty until the chores are loaded), `need-overdue`/`need-today` card class, `room-need` text, scoped CSS edges; `web/src/i18n/locales/rooms/{en,ro}.json`: `rooms.card.overdue`, `rooms.card.today`
- Decisions: `needs` returns `{}` unless `chores.state === "loaded"`, so the template only checks `needs[room.id]?.tone`
- Tests: T3: kitchen card shows `mdiSilverwareForkKnife`; 2 overdue + 1 today reads "2 overdue · 1 today" with `need-overdue`; a room with only an upcoming chore has no `room-need` and no edge class. `mockApi` gained an optional chores list (default unchanged)
- Review focus: the nested ternary for `tone`; RO plural `{n} întârziată | {n} întârziate` (called only with n ≥ 1)
- Deviation from the plan: Step 9's texts are committed with Step 6, since Step 6 uses them and each commit must pass its tests

## Increment 7: plan step "7. `RoomView` and `RoomChores`"

- Commit: `e9defaa` feat(web): show room, appliance and action icons on the room page
- Changes: `web/src/views/RoomView.vue`: `BasePage :icon`, Rename/Delete/Add appliance `prepend-icon`, appliance chip `prepend-icon`, chip menu Rename/Delete `prepend-icon`; `web/src/components/RoomChores.vue`: Add chore `prepend-icon`
- Decisions: none
- Tests: T4: `h1` shows the kitchen icon and keeps the text "Cooking corner"; the fridge chip shows `mdiFridgeOutline`; Rename, Delete, Add appliance and Add chore each contain an `svg` and keep their exact text
- Review focus: none special
- Deviation from the plan: none

## Increment 8: plan step "8. `ChoreRow` and `PlanRow`"

- Commit: `4f45903` feat(web): show action, due and menu icons on chore and plan rows
- Changes: `web/src/components/ChoreRow.vue`, `web/src/components/PlanRow.vue`: action icon before the title (`chore-icon`), due chip `prepend-icon` from `DUE_ICONS`, ⋮ button `:icon="UI_ICONS.menu"` replacing the bare `icon` attribute and the `<span>⋮</span>` (self-closing `v-btn`); ChoreRow Edit/Delete and PlanRow Done `prepend-icon`
- Decisions: none
- Tests: T5 (`ChoreRow.spec.js`): `vacuum` → `mdiVacuumOutline`, `null` → `mdiBroom`; the overdue chip shows `mdiAlertCircleOutline` and "Overdue"; ⋮ draws `mdiDotsVertical` and keeps "Actions for Wipe". T6 (`TodayView.spec.js`): a plan row with `action: "wipe"` shows `mdiSpray`; Done draws `mdiCheck` and keeps its text
- Review focus: the `icon` → `:icon` change on both ⋮ buttons (critique suggestion); upcoming chips get `undefined` as `prepend-icon` (no icon)
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 37 files, 270 passed, 0 failed |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built |

API untouched: its tests were not rerun.

## Notes for testing

- Start the emulators, the API and the web app as in `README.md`; use a household with several rooms, some with overdue and due-today chores.
- Manual pass from the plan, at 360 px: Rooms (card icons, need text and coloured start edge), a Room (title icon, chip icons, button icons), Chores, Today (row icons, Done icon, ⋮) and the room check-off dialog (checkboxes unchanged); any `v-select` (Add room, chore dialog) now shows its dropdown arrow.
- Check a room with a long name on a 360 px card: the card title is now `d-flex` (icon + name), which may stop Vuetify's ellipsis truncation.
- The e2e journey was not run; its only button locator (`Gata: <title>`) uses Done's unchanged `aria-label`.
- Production code: about 258 changed lines in 10 files (locale pair counted as one) plus `package.json`.
