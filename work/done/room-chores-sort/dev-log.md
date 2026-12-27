---
task: room-chores-sort
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: room-chores-sort

## Increment 1: plan step "1. parseSort with a key list"

- Commit: `0e2720d` feat(room-chores-sort): let parseSort take a list of valid keys
- Changes: `web/src/choreSort.js`: `parseSort(value, keys = SORT_KEYS)`, filter on `keys`; `web/src/__tests__/choreSort.spec.js`: T1
- Decisions: Prettier reformatted the two touched files (line endings); no other change
- Tests: T1: `room` is dropped with a key list, and `?sort=room` gives the default
- Review focus: the one-argument call (All chores page) behaves as before
- Deviation from the plan: none

## Increment 2: plan step "2. Builder prop"

- Commit: `3a11e8b` feat(room-chores-sort): add exclude prop to the sort builder
- Changes: `web/src/components/ChoreSortBuilder.vue`: prop `exclude` (default `[]`), `free` omits those keys
- Decisions: none
- Tests: covered by T4 in increment 3 (the Add menu has no Room)
- Review focus: JS-8 still holds (the builder emits new arrays only)
- Deviation from the plan: none

## Increment 3: plan step "3. RoomChores.vue"

- Commit: `77a6685` feat(room-chores-sort): sort the chores on the Room page
- Changes: `web/src/components/RoomChores.vue`: `criteria` and `shown` computed over the URL query, `setCriteria` with `router.replace`, builder above the list inside `<template v-if="shown.length">`, delete focus uses `shown`; `web/src/views/__tests__/RoomView.spec.js`: `mountView` takes a query and exposes the router, tests T2–T5, and due dates on the three chores of the delete-focus tests
- Decisions: none
- Tests: T2 default order, builder shown/hidden; T3 query order and toggle (query keys kept, history length unchanged); T4 `room` ignored and not offered; T5 new chore sorted in, focus after a delete follows the shown order
- Review focus: `shown` in `openDelete` and `focusAfterDelete`; `v-else` follows the `<template>` directly
- Deviation from the plan: the three chores of the existing delete-focus tests had no `nextDueAt`, so the default sort ordered them by title, not API order (the plan's tie risk, but it did break T6). The test data now gives them due dates in API order; the production code is unchanged. Impact: tests only.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 528 passed, 0 failed (RoomView.spec.js rerun after the last test fix: 58 passed) |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | succeeded |

## Notes for testing

- Open a room with several chores: the sort row appears above the list; `?sort=-minutes,due` sets it by URL; `room` is never offered.
