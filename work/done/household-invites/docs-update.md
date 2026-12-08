---
task: household-invites
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/37
---

# Documentation update: household-invites

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | two feature rows (owner invite routes; preview and accept); request-log and authentication rows name the invite routes; the current-household row points to `household-switcher`; an "Invite links" curl block under the API manual checks | `scope.md`, `plan.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | new module rows `api/src/invites.js`, `api/src/db/invites.js` and the `routes/invites.js` entry; `app.js`, `db/households.js` and `routes/households.js` rows extended; data model: the `Invite` entity and the member cap; main flow: invites paragraph and redacted log; decisions D126–D131 | `scope.md`, `plan.md`, `dev-log.md`, `review.md` |
| `docs/ROADMAP.md` | item 37 rewritten to the delivered API slice and marked done with PR 37; follow-ups `invites-ui`, `members-manage-api`, `members-manage-ui`, `household-switcher` | `scope.md` |
| `docs/TECH_DEBT.md` | TD-auth-api-F1 moved to `members-manage-api`; no new items (`tech-debt.md` empty, review F1 accepted without debt) | `tech-debt.md`, `review.md`, `plan.md` |
| `docs/KNOWN_ISSUES.md` | KI-onboarding-ui-2 now names `household-switcher`; no new items | `test-report.md`, `scope.md` |

## Proposed standards changes

- None

The task files move to `work/done/household-invites/` in the same commit.
