---
task: chores-write-api
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/15
---

# Documentation update: chores-write-api

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: chore POST and DELETE (fields, defaults, `once`, `dueOn`, the `fixed` placeholder, 400/404/409, the 400-chore cap on chore, room and appliance POSTs); manual checks: a curl block for chores | `pr.md`, `test-report.md`, `dev-log.md` |
| `docs/ARCHITECTURE.md` | Modules: `validation/chores.js`, `buildNewChore`, `once` in `recurrence.js`, `createChore` / `deleteChore` / `MAX_CHORES` in the store, the chore routes, `choreId` param and `withDue`; data model: `once`, chore IDs, cap; decisions D66 (chore cap), D67 (one-off and `dueOn`), D68 (missing body references → 400; fixed rules deferred); D57 points to D66 | `plan.md`, `scope.md`, `review.md` |
| `docs/ROADMAP.md` | Item 15 done with PR #15 and its delivered scope; new items 16 `chores-fixed-rules` (the moved R4 `fixed`, R5 and R6 fixed-branch criteria) and 17 `chores-edit-api`; later items renumbered (stage ranges 1–25 and 26–38) | `scope.md` (Follow-ups), `plan.md` (Placeholders) |
| `docs/TECH_DEBT.md` | Added TD-chores-write-api-1 (open); TD-households-write-api-F1 resolved (D66) | `tech-debt.md`, `scope.md` |
| `docs/KNOWN_ISSUES.md` | KI-read-api-2 closed; no new issues (`test-report.md`: none) | `scope.md`, `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/chores-write-api/` in the same commit.
