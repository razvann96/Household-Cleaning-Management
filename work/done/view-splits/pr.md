---
task: view-splits
artifact: pr
branch: view-splits
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/77
---

# refactor(web): split RoomView and TodayView into smaller components

## Summary

`RoomView.vue` (220 lines) and `TodayView.vue` (213 lines) are back under VUE-1's "about 200 lines": the room's appliance section moves into `RoomAppliances.vue` and the loaded today plan into `TodayPlanList.vue`. A refactor with no visible change: members see and do exactly what they did before.

## Changes

- `web/src/components/RoomAppliances.vue` (new): the heading, the "no appliances" text, the chips with their Rename/Delete menu, the Add button and the scoped chip CSS; it emits `add`, `rename(appliance)` and `delete(appliance)`.
- `web/src/views/RoomView.vue`: uses `RoomAppliances`; the dialogs stay in the view, outside the state branches, so a chores reload does not close them; the `TODO(TD-realtime-other-pages-1)` is removed; 220 → 169 lines.
- `web/src/components/TodayPlanList.vue` (new): reads the plan store and renders the summary, the chores list, "nothing fits" and the "Later" panel; it forwards the row events as `done(chore)` and `record(chore, action)`.
- `web/src/views/TodayView.vue`: uses `TodayPlanList`; `PlanRow` and the `chores`/`later` computeds are gone; `PostponeDialog`, `RoomCheckoffDialog` and `TodayNotice` are unchanged; 213 → 175 lines.
- Production size: 4 files, +150 / -104 lines; no new dependency; no test edited.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (emulators with the seed data, API and web dev server):

- `/rooms/kitchen`: the appliance chips, the Rename and Delete menus and Add behave as on `main`; the Add dialog stays open while another member edits a chore; a long appliance name is cut with "…" at 360 px.
- `/rooms/balcony`: "Niciun aparat în această cameră." with Add enabled.
- `/`: summary, rows, "Dacă mai ai timp" panel, Done and Undo; the Postpone dialog stays open while the plan refreshes.
- No console warnings or errors.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None added. Resolves TD-realtime-other-pages-1 (the `TODO` in `RoomView.vue`) and TD-freshness-elsewhere-1 (the view sizes).

## Follow-ups

- member-preferences-form: extract the preferences section of `SettingsView.vue` (283 lines) into `MemberPreferencesForm.vue` (TD-member-settings-ui-F1).
