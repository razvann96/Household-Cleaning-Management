---
task: chore-delete-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/27
---

# Documentation update: chore-delete-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Room page row: the ⋮ menu with Edit and Delete; the delete confirmation, the 404 handling and the failure message | `scope.md`, `pr.md` |
| `docs/ARCHITECTURE.md` | `chores.remove(id)` in the stores row; `ChoreRow` menu and `ChoreDeleteDialog` in the components row; the write flow names the chore delete; decisions D96 (row menu, confirmed delete) and D97 (a 404 counts as deleted) | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | Item 27 done, with PR 27; follow-up `undo-delete` now also covers chores | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | No change: no placeholders, no debt accepted (review F1 is a nit) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-chore-delete-ui-1: focus falls to `<body>` after a confirmed delete | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/chore-delete-ui/` in the same commit.
