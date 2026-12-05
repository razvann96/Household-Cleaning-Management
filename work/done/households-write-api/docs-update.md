---
task: households-write-api
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/12
---

# Documentation update: households-write-api

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: `POST /api/households` and `PATCH /api/households/:householdId` rows; the catalog names row names the API copy. Manual checks: curl for create, invalid body, owner rename, non-owner 403 | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Modules: `catalog/build.js`, `catalog/names/`, `validation/households.js`, `middleware/roles.js`; new functions in `db/users.js`, `db/households.js`, `routes/households.js`; `dates.js` formatter cache; seed uses the shared builders. Data model: household writers, field rules, auto-IDs. Main flow: API writes. Decisions D52–D58; D40 marked as replaced by D53 for its names source | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | Item 12 done with PR #12; follow-up `onboarding-exclusions` | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | Added TD-households-write-api-F1, F2, F3 (review); resolved TD-seed-data-F1, TD-seed-data-F2; TD-auth-api-F1 moved to `household-invites` | `review.md`, `plan.md`, `tech-debt.md` (none) |
| `docs/KNOWN_ISSUES.md` | Added KI-households-write-api-1 (`lastDoneAt` time of day lost on a zone change); KI-read-api-2 notes that created households store `choreCount` | `test-report.md`, `plan.md` |

## Proposed standards changes

- None

The task files move to `work/done/households-write-api/` in the same commit.
