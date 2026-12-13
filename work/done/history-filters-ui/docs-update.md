---
task: history-filters-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/64
---

# Documentation update: history-filters-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | History feature row: the room and person selects, the chore chip, the URL filter, filtered-empty and "No longer available" (the old "filters come with history-filters-ui" line removed); Room page row: History in the chore ⋮ menu; usage step 7 and manual check 22 extended with the filters | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `HistoryView`, history store, `ChoreRow` / `RoomChores`, new `HistoryFilters`, `UI_ICONS.history`; History flow paragraph; decisions D211 (filter in the URL, `router.replace`) and D212 (filter bar outside the state chain, unknown values readable) | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | item 65 `history-filters-ui` done with PR #64 (moved from the follow-ups); follow-ups `history-combined-filters` and `chores-history-link` added | `scope.md` |
| `docs/TECH_DEBT.md` | TD-history-infinite-scroll-1 resolved; no new debt (`tech-debt.md`, `review.md`: none accepted) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | unchanged: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/history-filters-ui/` in the same commit.
