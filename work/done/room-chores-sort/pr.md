---
task: room-chores-sort
artifact: pr
branch: room-chores-sort
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/81
---

# feat(room-chores-sort): sort the chores on the Room page

## Summary

A member can order the chores of one room by several criteria (due date, importance, minutes), as on the All chores page. The order is kept in the URL query `sort`, so it survives a reload. The Room page offers no `room` criterion. No API change and no new dependency.

## Changes

- `web/src/choreSort.js`: `parseSort(value, keys = SORT_KEYS)` accepts a list of valid keys; the one-argument call keeps its behavior.
- `web/src/components/ChoreSortBuilder.vue`: new prop `exclude` (default `[]`) hides criteria from the "Add criterion" menu.
- `web/src/components/RoomChores.vue`: the sort builder above the list when the room has chores; the order is a computed over `route.query.sort` (default due ascending, never-due last); changes use `router.replace` and keep the other query keys; the focus after a delete follows the shown order.
- Tests: `choreSort.spec.js` and `RoomView.spec.js` (default order, query order, toggle without a history entry, `room` ignored, new chore sorted in, delete focus).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix web run test:unit -- --run
npm --prefix web run lint
```

Manual: open a room with several chores. The sort row appears above the list; `?sort=-minutes,due` sets the order by URL; "Add criterion" never lists Room. The page was not tried in a real browser (no Firebase configuration or emulators in the test checkout); the mounted-component tests use a real router.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (528 passed) |

## Tech debt

- None

## Follow-ups

- room-chores-filters: the filters of the All chores page on the Room page, only if wanted.
