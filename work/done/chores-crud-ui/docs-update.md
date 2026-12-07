---
task: chores-crud-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/26
---

# Documentation update: chores-crud-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Room page row: repeat text for every type, add and edit chores (dialog, checks, POST, PATCH with changed fields only, fixed rule read-only, errors); manual check 15 (chores) | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | D93 (one dialog plus pure helper), D94 (answered chore placed in due order, count bump), D95 (assignees from `members`, `null` pool); new module `web/src/choreForm.js`; stores (`members`, `create`, `update`, `countChores`), components (`ChoreRow` repeat and Edit, `RoomChores`, `ChoreFormDialog`), `RoomView` 195 lines | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | Item 26 done with PR 26 and its narrowed scope; split parts added as items 27 `chore-delete-ui` and 28 `chore-form-more-options` (Stage 8, from the original item), later items renumbered 29–44; follow-ups `chores-fixed-rule-form`, `chore-move-ui` | `scope.md` |
| `docs/TECH_DEBT.md` | TD-appliance-delete-ui-F1 resolved; TD-rooms-chores-views-3 partly resolved (rule text left to `chores-fixed-rule-form`); no new items | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | No change (no known issues to record) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/chores-crud-ui/` in the same commit.
