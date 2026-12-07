---
task: appliance-delete-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/25
---

# Documentation update: appliance-delete-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Room page row: Delete in the appliance chip menu, the confirmation with the chore count, cascade, 409 and error handling; the add dialog keeps its type list; "comes with appliance-delete-ui" removed | `scope.md` R2–R7, `pr.md` |
| `docs/ARCHITECTURE.md` | `views/`, `stores/`, `components/` rows: `ApplianceDeleteDialog`, `removeAppliance`, `dropAppliance`, the types snapshot; main flow: an appliance delete drops its chores; decision D92 (own dialog, always confirm) | `scope.md` options, `plan.md`, diff |
| `docs/ROADMAP.md` | #25 `appliance-delete-ui` done with PR #25; no new follow-ups (`undo-delete`, `ui-ux-polish` already listed) | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-appliances-crud-ui-F1 resolved; TD-appliance-delete-ui-F1 added (`RoomView.vue` 204 lines); TD-rooms-chores-views-F2 location extended to `appliances.delete.*` | `review.md` F1, `scope.md` R7, `pr.md` |
| `docs/KNOWN_ISSUES.md` | KI-appliance-delete-ui-1: the API suite hung once in `seed-demo.test.js` | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/appliance-delete-ui/` in the same commit.
