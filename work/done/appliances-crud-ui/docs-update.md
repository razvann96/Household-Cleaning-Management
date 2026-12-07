---
task: appliances-crud-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/24
---

# Documentation update: appliances-crud-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Room page row: appliance chips with a Rename menu, "Add appliance" dialog, errors; "read-only" removed; manual check 14 (appliances) | `scope.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `RoomView`, stores (`addAppliance`, `renameAppliance`, `replaceRoom`, `chores.renameAppliance`) and `ApplianceFormDialog` rows; main flow of web writes; decisions D89 (chip menu), D90 (free types from the web catalog keys), D91 (add reloads the chores) | `plan.md`, `scope.md` |
| `docs/ROADMAP.md` | item 24 done with PR #24, narrowed to add and rename; new planned item 25 `appliance-delete-ui` (items after it renumbered, stage ranges 1–29 / 30–42); gestures added to `ui-ux-polish`; follow-ups `appliance-duplicates`, `custom-appliance-types`, `undo-delete` | `scope.md` |
| `docs/TECH_DEBT.md` | TD-appliances-crud-ui-F1 (raw type key in the select during an add's chores reload), open | `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-appliances-crud-ui-1 (long appliance name cut at the chip edge at 360 px) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/appliances-crud-ui/` in the same commit.
