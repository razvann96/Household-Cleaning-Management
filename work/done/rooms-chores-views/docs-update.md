---
task: rooms-chores-views
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/8
---

# Documentation update: rooms-chores-views

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: Rooms page and Room page added; the shell row no longer lists Rooms as a placeholder; the chores route row gains `due`. Setup: copy `web/.env.example` to `web/.env.local`. Configuration: `web/.env.local` reworded, `VITE_DEMO_HOUSEHOLD_ID` added. Manual check 9 (Rooms pages) | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `routes/households.js` (`due` on every chore), router (`/rooms/:roomId`), views (`RoomsView`, `RoomView`), components (`ChoreRow`); new rows `config.js` and `stores/`; main-flow paragraph for the Rooms pages; decisions D34 (household ID from the environment), D35 (`due` on each chore), D36 (load all chores once, room from the rooms list) | `scope.md`, `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | Item 8 done with PR 8; follow-up `romanian-plurals`. The other follow-ups (`seed-data`, `rooms-crud-ui`, `chores-crud-ui`, `auth-web-google`, `onboarding-ui`, `rooms-write-api`) are already planned items | `scope.md`, `plan.md`, `review.md` |
| `docs/TECH_DEBT.md` | Added TD-rooms-chores-views-1, -2, -3 and review findings -F1, -F2; TD-web-layout-shell-1 no longer covers Rooms (still open for Today and History) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | Added KI-rooms-chores-views-1 (Rooms navigation item not highlighted on a room page) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/rooms-chores-views/` in the same commit.
