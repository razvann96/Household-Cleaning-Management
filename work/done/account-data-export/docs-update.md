---
task: account-data-export
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/42
---

# Documentation update: account-data-export

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: a "Export my data" row for `GET /api/me/export` (shape, headers, 404, skipped households, no UI yet); Test → API: a "Data export" curl check | `plan.md`, `dev-log.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Module rows: `app.js` (stores to the me router), `routes/me.js` (`GET /me/export`, `householdEntry`), `db/households.js` (`listMemberCompletions`, `listMemberMinutes`), `db/invites.js` (`listInvitesByCreator`); decisions D149 (own data only, JSON, split from delete and UI) and D150 (nested field mask on `stats`) | `scope.md`, `plan.md`, `critique.md` |
| `docs/ROADMAP.md` | Item 42 done with PR 42, reworded as the export API; follow-ups `account-delete-api` and `account-data-ui` added; `ical-feed` widened (household ICS export) | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | No change: no new debt; TD-read-api-F1 stays open (it also covers the exported chores) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | No change: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/account-data-export/` in the same commit.
