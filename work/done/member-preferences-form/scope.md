---
task: member-preferences-form
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: member-preferences-form
roadmap_item: new
---

# Scope: Extract the member preferences form from SettingsView

## Goal

`SettingsView.vue` (283 lines, the last view over VUE-1's "about 200 lines") is back well under the limit, and TD-member-settings-ui-F1 is closed. Members see and do exactly what they did before (a refactor with no visible change).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A new `web/src/components/MemberPreferencesForm.vue` renders the preferences section: the heading, the loading and error states with Retry, the day rows, the budget error, Save, "Saved" and the save error, with their scoped `.day-row` styles | Given the change, when `wc -l` runs, then `SettingsView.vue` is under about 130 lines and imports nothing from `@/memberPreferences.js` |
| R2 | Behavior is unchanged: the same texts, `data-testid`s, states and responsive layout; unsaved budget edits still survive a language change | Given the change, when `test` runs, then `SettingsView.spec.js` and every other existing test pass with no test edited |
| R3 | The code stays clean | Given the change, when `lint` and `build` run, then both report nothing |

## Out of scope

- The system status block and the other Settings sections: they stay in `SettingsView.vue` (user's choice).
- New tests or a spec per component; moving the preferences cases out of `SettingsView.spec.js` (user's choice).
- `RoomCheckoffDialog.vue` (236) and `PlanRow.vue` (217): their debt items wait for a task that grows them.
- New features, visual changes, API changes.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Child component owning the form state (`MemberPreferencesForm.vue`) | the fix TD-member-settings-ui-F1 names; reads the household store itself, like the other Settings sections | moved lines count twice in the diff | chosen |
| A composable for the form logic | reuse of logic | the size is mostly template; the view would still be over 200 | rejected |
| Also move the system status block (`SettingsStatus.vue`) | view at ~75 lines | ~420 changed lines for no need | rejected (user's choice) |

Sources:

- https://vuejs.org/api/sfc-script-setup
- https://vuejs.org/guide/reusability/composables
- https://vuejs.org/api/sfc-css-features#scoped-css

## Constraints and assumptions

- Vue 3 `<script setup>`, Vuetify, the existing stores and `@/memberPreferences.js`. No new dependency.
- The form is filled only when `household.state` becomes `loaded` (the `watch` with `immediate`); the move must keep that so a saved language does not reset unsaved edits.
- `SettingsView.spec.js` mounts the whole page tree, so it covers the new component without edits.

## Impact

- Code areas touched: `web/src/views/SettingsView.vue`, new `web/src/components/MemberPreferencesForm.vue`
- Blast radius: low. Web only, presentation only; the existing spec guards behavior.
- Increment budget: about 350 changed lines in 2 files, over the ~300 guideline because moved lines count on both sides; accepted by the user on 2026-12-18 as a move-only refactor.

## Split and placeholders

Not needed: one move, no placeholder.

## Follow-ups

- None

## Open questions

- None
