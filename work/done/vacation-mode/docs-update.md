---
task: vacation-mode
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/38
---

# Documentation update: vacation-mode

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Profile row: `away` in `PATCH /api/me` (limits, `fields.away`, `null` clears it, no UI yet); plan row: away-day shape, away members' chores to others, the spread after the return and its limits ("overdue" in the lists, clearing cancels the spread); curl examples for set, plan, 400 and clear | `scope.md`, `plan.md`, `dev-log.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Modules `app.js`, `routes/` (me), `db/users.js`, `validation/users.js`, `plan.js`, `routes/households.js`; User entity `away`; daily-plan flow; decisions D132–D136 | `scope.md`, `plan.md`, `dev-log.md`, `review.md` |
| `docs/ROADMAP.md` | Item 38 rewritten to what shipped (per member, API) and marked done with PR #38; follow-ups `vacation-mode-ui`, `household-pause` | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | No change: no placeholders, no debt accepted in review | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | No change: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/vacation-mode/` in the same commit.
