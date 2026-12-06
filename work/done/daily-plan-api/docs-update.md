---
task: daily-plan-api
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/21
---

# Documentation update: daily-plan-api

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Profile row: `PATCH /api/me` with `timeBudget`; new feature row for `GET .../plan/today`; manual curl checks for both (plan step 7, TEST-8) | `scope.md`, `plan.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Modules: new `plan.js`, `validation/users.js`; `updateProfile` and `timeBudget` in `db/users.js`; `listCompletionsBetween`; the plan route and `userStore` in the households router and `app.js`; `DAY_MS` exported from `dates.js`; stale "Reused by daily-plan-api" removed from `recurrence.js`. Data model: `timeBudget` on User. Main flow: the plan. Decisions D80 (greedy packing), D81 (priority), D82 (budget minus today's minutes, `doneAt` range query) | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | Item 21 done with PR 21; follow-up `recovery-mode` | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | unchanged: no placeholders, no debt accepted, no open item resolved | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | unchanged: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/daily-plan-api/` in the same commit.
