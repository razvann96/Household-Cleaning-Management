---
task: today-notice-household-check
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/79
---

# Documentation update: today-notice-household-check

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Removal paragraph: Today's snackbar closes on a household change; no stale Undo / photo alert; photo goes to the household of the tap | `scope.md`, `pr.md` |
| `docs/ARCHITECTURE.md` | `TodayNotice` component line: upload to the captured household, `report` helper; removal paragraph extended; decision D232 | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | Item 80 added as done with PR #79 (`roadmap_item: new`); follow-up row removed; stage 10 range 34–80; no new follow-ups | `scope.md`, `plan.md` |
| `docs/TECH_DEBT.md` | TD-removed-member-redirect-F4 resolved; nothing new (review F1 is a nit, not accepted as debt) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-removed-member-redirect-1 closed; nothing new | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/today-notice-household-check/` in the same commit.
