---
task: room-completions
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/20
---

# Documentation update: room-completions

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: the room completion route; Manual checks: three `curl` calls for a whole room on the seeded kitchen | `scope.md`, `pr.md`, `test-report.md` (E1, E2, E6) |
| `docs/ARCHITECTURE.md` | `completions.js` (`splitMinutes`, `buildRoomCompletions`), `validation/completions.js` (`parseRoomCompletionBody`), `db/households.js` (`createRoomCompletions`, `toStoredChore`), `routes/households.js` (the route); decision D79 (ticked chores, leave out and report, split by default minutes, 201 without `Location`, as the critique suggested) | `plan.md`, `dev-log.md`, `critique.md` |
| `docs/ROADMAP.md` | item 20 done with PR #20, description updated to the confirmed scope; no new follow-ups | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | no new items; TD-completions-undo-F1 stays open, noted that this task touched the file without the fix | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | unchanged: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/room-completions/` in the same commit.
