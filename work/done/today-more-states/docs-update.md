---
task: today-more-states
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/30
---

# Documentation update: today-more-states

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Today feature row: the ⋮ menu (Partly done, Skip, Postpone…, Did it yesterday), the postpone dialog and range, action-specific snackbar, 409 by day; old "come with `today-more-states`" removed; manual check 17 notes ⋮ wrapping; new manual check 18 | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | new module `planActions.js`; `PlanRow` ⋮ menu and `PostponeDialog` in components; `TodayView` `onRecord`; `plan.js` `complete(chore, body)`; Today main flow; decisions D104 (⋮ menu, one store path) and D105 (postpone dialog, Undo for every action) | `plan.md`, `review.md` |
| `docs/ROADMAP.md` | item 30 done with PR #30; follow-up `today-past-days` | `scope.md` |
| `docs/TECH_DEBT.md` | unchanged: no placeholders, no debt accepted in review (F1 is a nit) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-today-ui-1 updated with the 360 px ⋮ wrapping; KI-today-more-states-1 (Did it yesterday on a fixed-day chore can leave it due today) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/today-more-states/` in the same commit.
