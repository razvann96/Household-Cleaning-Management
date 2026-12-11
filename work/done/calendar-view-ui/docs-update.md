---
task: calendar-view-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/55
---

# Documentation update: calendar-view-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Calendar page feature row; app shell row gains `/calendar` (sidebar only); Usage step 8 "Calendar" (Settings becomes 9); manual check 30 | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | new module row `web/src/calendarView.js`; router, views, stores and components rows gain `/calendar`, `CalendarView.vue`, `calendar.js`, `CalendarToolbar.vue` and the `desktopOnly` sidebar item; main-flow paragraph "The Calendar page"; decisions D192–D195 | `plan.md` (Interfaces and data), `dev-log.md` |
| `docs/ROADMAP.md` | item 55 calendar-view-ui added as done with PR 55 (`roadmap_item: new`); `deploy` renumbered 56; follow-up row removed; `today-header-component` updated to 199 lines; `calendar-vacation` stays open | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-calendar-view-ui-F2 added (stale `today` from an earlier visit) | `review.md` F2 |
| `docs/KNOWN_ISSUES.md` | KI-calendar-view-ui-1 (24 px month entries, C2), -2 (40 px week/day header button, F1), -3 (31 px week columns at 360 px), -4 ("+N more" never shown) | `critique.md`, `review.md`, `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/calendar-view-ui/` in the same commit.
