---
task: account-delete-api
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/62
---

# Documentation update: account-delete-api

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | feature row "Delete my account" (`DELETE /api/me`); manual curl checks for a sole and a shared household, 403 and 401 | `scope.md`, `plan.md`, `test-report.md` (E15) |
| `docs/ARCHITECTURE.md` | `app.js` (`photoStore` to the me router), `auth.js` (`authTime`), `me.js` (`DELETE /me`, `eraseFromHousehold`), new store methods in `households.js`, `invites.js`, `photos.js`, `users.js`; Completion `by` and Stats data model notes; decision D207 | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | item 63 account-delete-api added as done with PR #62 (`roadmap_item: new`), removed from Follow-ups; `account-data-ui` follow-up now names TD-account-delete-api-1 | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-account-delete-api-1 (empty name in History) added, open | `tech-debt.md` |
| `docs/KNOWN_ISSUES.md` | KI-account-delete-api-1 (households left earlier keep the name), KI-account-delete-api-2 (an older token can recreate an empty profile) | `plan.md`, `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/account-delete-api/` in the same commit.
