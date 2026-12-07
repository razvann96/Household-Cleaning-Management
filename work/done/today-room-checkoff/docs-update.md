---
task: today-room-checkoff
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/31
---

# Documentation update: today-room-checkoff

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Today page row: the room check-off (dialog, default ticks, Done/Skip, minutes, notice, Undo all, errors), task added; stale "comes with `today-room-checkoff`" removed; manual check 19 | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | new modules `roomCheckoff.js`, `svgIcon.js`; `TodayView`, plan store (`completeRoom`, `roomPending`, `undoAll`, `remove`) and `RoomCheckoffDialog` described; Today flow sentence; decisions D106–D108 | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | item 31 done with PR 31; follow-up `room-page-checkoff` | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-today-room-checkoff-F1 (file sizes, VUE-1), F2 (`DUE_COLORS` copy), F3 (intermittent web test) | `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-today-room-checkoff-1 (Vuetify icons not drawn, `v-select` arrow), KI-today-room-checkoff-2 (undo error stays) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/today-room-checkoff/` in the same commit.
