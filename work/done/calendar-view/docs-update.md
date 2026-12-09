---
task: calendar-view
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/39
---

# Documentation update: calendar-view

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | feature row for `GET .../calendar` (answer, projection rules, query limits, errors); curl examples after the daily plan | `scope.md`, `plan.md`, `dev-log.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | module rows `api/src/calendar.js` and `api/src/validation/calendar.js`; `recurrence.js` exports `nextOccurrenceDay`; the calendar route in the `routes/households.js` row; a main-flow paragraph; decisions D137–D139 | `plan.md`, `dev-log.md`, `critique.md` |
| `docs/ROADMAP.md` | item 39 done (the API) with PR 39; follow-ups `calendar-view-ui` and `calendar-vacation` | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | unchanged: no placeholder, no finding accepted as debt (review F1 is a nit) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | unchanged: no known issue to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/calendar-view/` in the same commit.
