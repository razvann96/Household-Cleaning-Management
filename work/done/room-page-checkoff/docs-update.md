---
task: room-page-checkoff
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/92
---

# Documentation update: room-page-checkoff

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Room page entry: the "Check off room" button, the fixed-room dialog, snackbar with Undo, rows refresh, undo-failure alert | `scope.md`, `pr.md` |
| `docs/ARCHITECTURE.md` | D244: `roomId` prop on `RoomCheckoffDialog`, `TodayNotice` emits `undone` | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | Item 93 added as done with the pull request; the planned row removed | `scope.md` |
| `docs/TECH_DEBT.md` | No change (no open items, none accepted in review) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-room-page-checkoff-1 (phone-width wrapping not checked in a browser) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/room-page-checkoff/` in the same commit.
