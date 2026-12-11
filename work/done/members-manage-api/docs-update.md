---
task: members-manage-api
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/57
---

# Documentation update: members-manage-api

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: `PATCH /api/households/:householdId` takes `ownerId`; new row for `DELETE .../members/:memberId` (leave, remove, heir, 409, unlink, chores to the pool). Manual checks: an API block for 403, 404, 400 `fields.ownerId`, transfer and leave | `pr.md`, `plan.md` (Interfaces), `test-report.md` |
| `docs/ARCHITECTURE.md` | Routes, `db/users.js` (`unlinkHouseholdInTransaction`), `validation/households.js` (`checkOwnerId`), `db/households.js` (`removeMember`, `updateHousehold(..., by)`); data model prose and Household entity; a main-flow paragraph; decisions D199 (one member route, no `router.param`) and D200 (heir = first remaining member, sole member 409, chores to the pool) | `plan.md`, `dev-log.md`, `scope.md` (Options) |
| `docs/ROADMAP.md` | Item 58 `members-manage-api` added as done with PR 57 (`roadmap_item: new`), stage 10 range 34–58; follow-up row removed; `members-manage-ui` updated; follow-up `member-name-refresh` added | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-auth-api-F1 moved to `member-name-refresh`; TD-digest-quiet-hours-F1 marked resolved by household-switcher | `scope.md` (Out of scope), `plan.md` (Context), `dev-log.md` |
| `docs/KNOWN_ISSUES.md` | KI-household-switcher-1 closed; KI-members-manage-api-1 (`MAX_OWNED` after a transfer or leave), -2 (chore edit racing a removal), -3 (invites survive a transfer or leave) added | `plan.md` (Risks), `dev-log.md`, `pr.md` |

## Proposed standards changes

- None

The task files move to `work/done/members-manage-api/` in the same commit.
