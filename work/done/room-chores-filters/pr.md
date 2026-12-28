---
task: room-chores-filters
artifact: pr
branch: room-chores-filters
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/82
---

# feat(room-chores-filters): filter the chores on the Room page

## Summary

A member can narrow the chores of one room by assignee and by due state, as on the All chores page. The filters live in the URL query beside `sort` (`assignee`, `due`), so they survive a reload and back/forward. When nothing matches, an empty state offers Clear filters, which keeps `sort`.

## Changes

- `web/src/components/ChoreFilters.vue`: new prop `hideRoom` (default false) hides the room select; All chores is unchanged.
- `web/src/components/RoomChores.vue`: filters from `route.query` (room forced to null, `room` in the URL ignored and kept), room chores filtered by `filterChores`, then sorted; `router.replace` keeps other query keys; empty state with Clear filters; delete focus follows the shown order.
- `web/src/views/__tests__/RoomView.spec.js`: four new tests; three appliance tests now look for the select inside the appliance dialog.
- No API change, no new dependency, no new texts (the All chores messages are reused in both locales).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix web run test:unit -- --run
npm --prefix web run lint
npm --prefix web run build
```

Manual: open a room with several chores at 360 px, filter by assignee and due chips, reload (filters stay, no extra history entry), open `?room=x` (no filtering by room), open `?due=bogus&assignee=gone` (due off, select shows "No longer available").

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (532 passed, lint clean, build succeeds) |

## Tech debt

- None

## Follow-ups

- chores-history-link: a History link on the All chores page (existing).
