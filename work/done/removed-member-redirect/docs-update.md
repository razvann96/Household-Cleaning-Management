---
task: removed-member-redirect
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/59
---

# Documentation update: removed-member-redirect

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Settings → Members: the "forbidden errors until a reload" limitation replaced by the removal exit and notice; `removed-member-redirect` added to the Settings row's tasks | `scope.md`, `pr.md` |
| `docs/ARCHITECTURE.md` | `http.js` (`onApiError`), `householdExit.js` (forced replace, plan reload, `NOT_MEMBER`, `exitRemoved`, `watchRemoval`), household store (`removedNotice`), `App.vue` (watch and snackbar), `MemberActionDialog.vue` (own Leave 403/404); the members flow paragraph; new decision D203 | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | item 60 `removed-member-redirect` done with PR #59 (removed from Follow-ups); follow-up `today-notice-household-check` added (`history-filters-ui` already listed) | `scope.md`, `review.md` F4 |
| `docs/TECH_DEBT.md` | TD-members-manage-ui-1, -F1, -F2 resolved; TD-removed-member-redirect-F4 added (open) | `review.md`, `tech-debt.md` |
| `docs/KNOWN_ISSUES.md` | KI-members-manage-ui-1, -2 closed; KI-removed-member-redirect-1 added (review F4, accepted as a known issue; the test report records none) | `review.md`, `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/removed-member-redirect/` in the same commit.
