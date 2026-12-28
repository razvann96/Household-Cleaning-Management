---
task: room-chores-filters
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: room-chores-filters

## Increment 1: plan step 1. `ChoreFilters.vue`

- Commit: `0396140` feat(room-chores-filters): let ChoreFilters hide the room select
- Changes: `web/src/components/ChoreFilters.vue`: prop `hideRoom` (default false), `v-if="!hideRoom"` on the room select; header comment updated
- Decisions: none
- Tests: none of its own; the existing All chores tests (T5) still pass
- Review focus: the default keeps All chores unchanged
- Deviation from the plan: none

## Increment 2: plan steps 2 and 3. `RoomChores.vue` and tests

- Commit: `bcd4395` feat(room-chores-filters): filter the chores on the Room page
- Changes:
  - `web/src/components/RoomChores.vue`: `filters` (room forced to null), `inRoom`, filtered then sorted `shown`, `setFilters` (restores `room` in the query), `clearFilters`; `ChoreFilters hide-room` under the sort builder; empty state with Clear filters; outer `v-if` now `inRoom.length` (165 lines)
  - `web/src/views/__tests__/RoomView.spec.js`: tests T1 to T4; three existing appliance tests now look for the select inside `ApplianceFormDialog`
- Decisions: test helper `clickNav` waits for the `router.replace` navigation after a click
- Tests: T1 controls shown (no room select) only for a room with chores; T2 filters and sort order, `room` ignored and kept in the URL; T3 replace keeps `sort` and other keys, stale assignee/due shown as no longer available with empty state; T4 empty state, Clear filters keeps `sort`, delete focus follows the filtered order
- Review focus: `setFilters` re-adding `room`; `v-if` on `inRoom` so the controls stay when nothing matches
- Deviation from the plan: three existing appliance tests used `wrapper.findComponent(VSelect)`, which now finds the assignee select first; narrowed to the appliance dialog. Test-only, no impact on scope.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 532 passed, 0 failed |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | succeeds |

## Notes for testing

- Open a room with several chores, filter by assignee and due chips; reload keeps the filters (URL query). Check at 360 px. The room select is absent; `?room=x` is ignored.
