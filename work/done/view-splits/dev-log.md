---
task: view-splits
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: view-splits

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan steps "1. Create `RoomAppliances.vue`" and "2. Use it in `RoomView.vue`"

- Commit: `6b93eac` refactor(web): move the room appliance section into RoomAppliances
- Changes: `web/src/components/RoomAppliances.vue`: new; the heading, "no appliances" text, chips with the Rename/Delete menu and Add, copied unchanged except the three handlers (`emit('rename'|'delete', appliance)`, `emit('add')`) and `:disabled="!canAdd"`; the scoped chip CSS moved with its comments
- Changes: `web/src/views/RoomView.vue`: the `TODO(TD-realtime-other-pages-1)` line, the appliance markup and the `<style scoped>` block removed; `<RoomAppliances :room :can-add="freeTypes.length > 0" @add="openForm()" @rename="openForm" @delete="openDelete" />` after `FreshnessLine`; 220 → 169 lines
- Decisions: `label` is defined in both files (the child for the chips, the view for the dialogs), as the plan says; a shared prop would couple the child to the view
- Tests: T1 (existing `RoomView.spec.js`, unedited): chips, menus, Add disabled with no free type, dialogs open across a chores reload
- Review focus: `@add="openForm()"` (not `@add="openForm"`), so `selected` is `null` (add), never an event argument; the dialogs' `<template v-if="room">` is unchanged and still outside the state branches (R3)
- Deviation from the plan: steps 1 and 2 share one commit. Why: step 1 alone adds an unused component; together they are one testable increment (GIT-3). Impact: none on the code

## Increment 2: plan steps "3. Create `TodayPlanList.vue`" and "4. Use it in `TodayView.vue`"

- Commit: `f526a80` refactor(web): move the loaded today plan into TodayPlanList
- Changes: `web/src/components/TodayPlanList.vue`: new; reads `usePlanStore()`; `chores` and `later` computeds moved from the view; summary, both `PlanRow` lists, "nothing fits" and Later copied unchanged, the row events forwarded as `done(chore)` and `record(chore, action)`
- Changes: `web/src/views/TodayView.vue`: `PlanRow` import and the `chores`/`later` computeds removed; `empty` reads `plan.plan?.chores?.length` and `plan.plan?.later?.length`; the loaded `<template v-else>` replaced by `<TodayPlanList v-else @done="(chore) => onRecord(chore, 'done')" @record="onAction" />`; 213 → 175 lines
- Decisions: none
- Tests: T2 (existing `TodayView.spec.js`, unedited): summary, rows, Done, ⋮ actions, Postpone dialog across a refresh, "nothing fits", Later
- Review focus: `empty` is equivalent to the old `chores.length === 0 && later.length === 0` (missing arrays count as empty in both); `v-else` on the component keeps the `TodayAway` / empty / list chain; `PostponeDialog`, `RoomCheckoffDialog` and `TodayNotice` unchanged, outside the branches (R6)
- Deviation from the plan: steps 3 and 4 share one commit, as in increment 1. The plan's line numbers for `TodayView.vue` were wrong (critique suggestion); the block was found by content (lines 156–196)

## Increment 3: plan step "5. Check"

- Commit: none (checks only)
- Results: `wc -l`: `RoomView.vue` 169, `TodayView.vue` 175 (R1 < 200, R2 < about 180); `grep "TODO(TD-realtime-other-pages-1)" RoomView.vue` and `grep PlanRow TodayView.vue`: no match; `git diff --stat main -- web/src/views/__tests__`: empty; no `[Vue warn]` in the two view specs
- Production size: 150 insertions, 104 deletions in 4 files

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 263 passed, 0 failed |
| test: `npm --prefix web run test:unit -- --run` | 519 passed, 0 failed (62 files) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | succeeds |

## Notes for testing

- A refactor with no visible change: the Room page (appliance chips, Rename/Delete menu, Add, dialogs) and the Today page (summary, rows, Done, ⋮ actions, Postpone, "nothing fits", Later) should look and behave as on `main`.
- Worth checking by hand: a long appliance name is still cut with "…" (scoped CSS moved into the child), and the Postpone or appliance dialog stays open while the plan or the chores reload.
