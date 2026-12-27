---
task: room-chores-sort
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/81
---

# Documentation update: room-chores-sort

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Room page row: the sort builder, the `sort` query, no Room criterion | `scope.md`, `pr.md` |
| `docs/ARCHITECTURE.md` | `parseSort` keys parameter, Room page sort flow, decision D234 | `plan.md` |
| `docs/ROADMAP.md` | item 82 done with the pull request; the follow-up `room-chores-sort` replaced by `room-chores-filters` | `scope.md` |
| `docs/TECH_DEBT.md` | no change (no debt; review F1 is a nit, not accepted as debt) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-room-chores-sort-1: one unidentified flaky test in a cold run | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/room-chores-sort/` in the same commit.
