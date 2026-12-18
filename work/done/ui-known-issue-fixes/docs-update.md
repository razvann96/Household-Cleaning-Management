---
task: ui-known-issue-fixes
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/75
---

# Documentation update: ui-known-issue-fixes

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Settings › Away: one click picks a single day, the hint, "at least one picked day"; navigation: Rooms current on a Room page; chore delete: focus to the next or previous ⋮, else Add chore | `scope.md` (R1–R5), `pr.md` |
| `docs/ARCHITECTURE.md` | router: nested `/rooms` parent; `awayPeriod.js`: `incomplete` only for an empty model; `ChoreDeleteDialog` `deleted`, `ChoreRow.focusMenu()`, `RoomChores` focus; decisions D227 (nested Rooms routes), D228 (focus after delete) | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | item 76 `ui-known-issue-fixes` added as done with PR #75 (`roadmap_item: new`); stage 10 range now 34–76; no follow-ups (`scope.md`: none, `plan.md`: no placeholders) | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | no change: `tech-debt.md` has no items, `review.md` accepted none | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | closed KI-vacation-mode-ui-2, KI-rooms-chores-views-1, KI-chore-delete-ui-1; added KI-ui-known-issue-fixes-1 (focus on `<body>` after Cancel or Escape in the delete dialog) | `scope.md`, `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/ui-known-issue-fixes/` in the same commit.
