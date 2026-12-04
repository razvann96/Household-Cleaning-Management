---
task: seed-data
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/9
---

# Documentation update: seed-data

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: the `seed` command and emulator persistence; Configuration: `VITE_DEMO_HOUSEHOLD_ID` = a demo household; Run: `seed:catalog` and `seed` steps, Ctrl+C export to `emulator-data/`; Manual checks: demo data check, Rooms and Households checks use `demo-apartment` instead of a hand-written household | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | API modules `recurrence.js`, `seed/`, new functions in `dates.js` and `db/households.js`; `emulator-data/` row; data model: appliance, recurrence, assignee and date shapes; decisions D37–D41 | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | item 9 done with PR #9; no new follow-ups (`scope.md`: none; the plan's placeholder is removed by the planned `auth-api`) | `scope.md`, `plan.md`, `pr.md` |
| `docs/TECH_DEBT.md` | added TD-seed-data-1, TD-seed-data-F1, TD-seed-data-F2; none resolved | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | added KI-seed-data-1 (seed hangs without emulators), KI-seed-data-2 (Faker titles) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/seed-data/` in the same commit.
