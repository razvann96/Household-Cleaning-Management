---
task: chores-edit-api
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/17
---

# Documentation update: chores-edit-api

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Chores feature row: `PATCH .../chores/:choreId` (patchable fields, rescheduling, moves, no overwrite on a re-added appliance); three PATCH curl checks in the Chores manual checks | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Modules: `buildChoreChanges`, `parsePatchChoreBody`/`choreChecks`, `updateChore`, `addAppliance` auto-ID, `toChoreRecord`, the PATCH route; Chore ID rule in the data model; D61 extended to chore copies and D63 note (review F3); new D71 (rescheduling) and D72 (move keeps the ID, appliance cleared, auto-ID on a clash) | `plan.md`, `review.md`, `scope.md` |
| `docs/ROADMAP.md` | Item 17 done with PR #17; the ID-clash note now names its resolution (D72); no new follow-ups (`chores-crud-ui` and `completions-api` already planned) | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | No change: no placeholders, review F1/F2 optional and not accepted as debt | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | No change: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/chores-edit-api/` in the same commit.
