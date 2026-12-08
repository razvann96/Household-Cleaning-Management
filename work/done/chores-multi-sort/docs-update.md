---
task: chores-multi-sort
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/35
---

# Documentation update: chores-multi-sort

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | New All chores feature row; app shell row with five items and `/chores`; sign-in row lists All chores; manual check 7 says five links; new manual check 23 | `scope.md`, `plan.md`, `test-report.md` (E1–E12) |
| `docs/ARCHITECTURE.md` | `choreSort.js` row; router, views and components rows (`ChoresView`, `ChoreSortBuilder`, `ChoreRow` `overview`, five navigation items and the `min-width: 0` rule); an All chores main-flow paragraph; decisions D118–D120 | `plan.md`, `dev-log.md`, `scope.md` (options) |
| `docs/ROADMAP.md` | Item 35 done with PR 35; follow-ups `chores-list-filters` and `room-chores-sort` | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | Added TD-chores-multi-sort-F1, -F2, -F3; TD-today-room-checkoff-F2 stays open, its note now names this task | `review.md`, `tech-debt.md` |
| `docs/KNOWN_ISSUES.md` | No change: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/chores-multi-sort/` in the same commit.
