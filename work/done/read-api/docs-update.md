---
task: read-api
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/6
---

# Documentation update: read-api

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | feature row for the four read routes (filters, errors, open until `auth-api`); manual checks with curl | `scope.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | API modules `dates.js`, `db/households.js`, `routes/households.js`; routes list; decisions D28–D30 (in-memory sort, `due` by time zone, stored `choreCount`) | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | item 6 done with the pull request; wording of the placeholder updated (no demo household) | `pr.md`, `scope.md` |
| `docs/TECH_DEBT.md` | TD-read-api-1 (open routes), TD-read-api-F1 (chore fields spread unfiltered) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-read-api-1 (open reads), KI-read-api-2 (`choreCount` stays 0) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/<slug>/` in the same commit.
