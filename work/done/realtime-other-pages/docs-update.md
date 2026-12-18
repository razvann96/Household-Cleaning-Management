---
task: realtime-other-pages
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/74
---

# Documentation update: realtime-other-pages

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | rules row names rooms and the four live pages; new feature row "Live Rooms, Room page and All chores"; `VITE_FIRESTORE_EMULATOR_HOST` serves all live pages; user guide step 6; manual check 38 | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | overview, database row, `firestore.rules`, `householdListener.js` (`rooms`), `livePlan.js` → `liveUpdates.js`, stores' `refresh()`, `LiveChip.vue`; household switch sentence; a "Live Rooms, Room and All chores" paragraph; decisions D225 (rooms readable, amends D122) and D226 (generic composable, silent refresh, shared chip) | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | item 75 `realtime-other-pages` added as done (PR 74); follow-up row replaced by `history-live` and `room-view-split`; `today-header-component` updated (213 lines, chip moved) | `scope.md`, `plan.md`, `tech-debt.md` |
| `docs/TECH_DEBT.md` | added TD-realtime-other-pages-1, -F1, -F2; TD-freshness-elsewhere-1 updated with the new line counts | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | no new issue; KI-realtime-today-1 to -4 now name Rooms, a Room page and All chores | `test-report.md`, `scope.md` |

## Proposed standards changes

- None

The task files move to `work/done/realtime-other-pages/` in the same commit.
