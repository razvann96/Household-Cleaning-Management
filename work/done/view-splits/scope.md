---
task: view-splits
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: view-splits
roadmap_item: new
---

# Scope: Split RoomView and TodayView into smaller components

## Goal

`RoomView.vue` (220 lines) and `TodayView.vue` (213 lines) are back under VUE-1's "about 200 lines". Members see and do exactly what they did before (a refactor with no visible change).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A new `web/src/components/RoomAppliances.vue` renders the room's appliance section: the heading, the "no appliances" text, the chips with their Rename/Delete menu and the Add button | Given the change, when `wc -l` runs, then `RoomView.vue` is under 200 lines and has no `TODO(TD-realtime-other-pages-1)` |
| R2 | A new `web/src/components/TodayPlanList.vue` renders the loaded plan: the summary, the chores list, "nothing fits" and the "Later" panel, and sends Done and the other actions up to `TodayView` | Given the change, when `wc -l` runs, then `TodayView.vue` is under about 180 lines and has no `PlanRow` |
| R3 | Behavior is unchanged: the same texts, `data-testid`s and states. The appliance and postpone dialogs stay open through a reload of the chores or the plan, as before | Given the change, when `test` runs, then `RoomView.spec.js`, `TodayView.spec.js` and every other existing test pass with no test edited |
| R4 | The code stays clean | Given the change, when `lint` and `build` run, then both report nothing |

## Out of scope

- `SettingsView.vue` (283 lines): follow-up `member-preferences-form`.
- `RoomCheckoffDialog.vue` (236) and `PlanRow.vue` (217): their tech debt items are triggered only by "the next task that grows" those files.
- New features, visual changes, new tests or specs per component, API changes.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Child components with props and emits | VUE-1's own fix; the parent keeps the data flow and the dialogs | moved markup counts twice in the diff | chosen |
| Composables for the logic | reuse of logic | the size is in the templates, not in the script | rejected |
| Today: move the header (chip, Room and Calendar buttons) into a component, as TD-realtime-today-F2 says | small diff | leaves about 190 lines and keeps the duplicated `PlanRow` block | rejected (user's choice) |
| Today: move the plan list into `TodayPlanList` | about 170 lines left; the view no longer holds the plan rows | a slightly larger diff | chosen |
| All three views in one task | one PR | about 650 changed lines, twice the budget | rejected (user's choice) |

Sources:

- https://vuejs.org/api/sfc-script-setup
- https://vuejs.org/guide/reusability/composables
- https://github.com/vuejs/core/issues/6400

## Constraints and assumptions

- Vue 3 `<script setup>`, Vuetify, the existing stores. No new dependency.
- In `RoomView` the dialogs sit outside the state branches so that a chores reload does not close them (room-view R7). The split must keep that: the dialogs stay in the view, or else stay mounted across the loading state.
- The existing view specs mount the whole component tree, so they cover the new components without edits.

## Impact

- Code areas touched: `web/src/views/RoomView.vue`, `web/src/views/TodayView.vue`, plus 2 new components in `web/src/components/`
- Blast radius: low. Only the web app and only presentation; the existing specs guard behavior.
- Increment budget: fits, about 250 changed lines (moved lines count on both sides) in 4 files.

## Split and placeholders

The tech debt item asked for three splits. This task covers Room and Today; `member-preferences-form` (Settings, about 360 changed lines, move only) is the next task. No placeholder is needed.

## Follow-ups

- member-preferences-form: extract the preferences section of `SettingsView.vue` into `MemberPreferencesForm.vue` (TD-member-settings-ui-F1).

## Open questions

- None
