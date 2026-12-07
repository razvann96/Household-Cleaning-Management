---
task: today-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/29
---

# Documentation update: today-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | new Today page feature row; the shell row says only History is a placeholder; manual check 17 (Today) | `scope.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | router, views (`TodayView`, `PlaceholderView` History only), stores (`plan.js`), components (`PlanRow`); Today main flow; decisions D101–D103 (Undo snackbar, refetch after writes, collapsed later section) | `plan.md`, `scope.md` |
| `docs/ROADMAP.md` | item 29 done with PR #29 and its slice described; new items 30 `today-more-states` and 31 `today-room-checkoff`; later items renumbered (stage 10 now 34–46) | `scope.md` |
| `docs/TECH_DEBT.md` | TD-web-layout-shell-1 partly resolved (History only); no new debt, review accepted none | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-today-ui-1 (long title wraps the Done button at 360 px) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/today-ui/` in the same commit.
