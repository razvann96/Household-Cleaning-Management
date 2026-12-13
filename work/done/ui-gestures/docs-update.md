---
task: ui-gestures
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/67
---

# Documentation update: ui-gestures

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: a "Touch gestures" row (long-press menus on Room and Today rows, swipe right to Done); Manual checks: check 34 for the gestures | `scope.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Web modules: `ChoreRow.vue` and `PlanRow.vue` gestures; decisions D215 (Vuetify `v-touch-hold` and `v-touch`, `v-model` menus, touch only) and D216 (the swipe logic: constant `SWIPE`, axis lock, 40% commit) | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | Item 68 `ui-gestures` added as done with PR #67; the `ui-gestures` follow-up removed; stage 10 range now 34–68 | `scope.md` (`roadmap_item: new`), `pr.md` |
| `docs/TECH_DEBT.md` | TD-ui-gestures-F1 (PlanRow size), F2 (pinch-zoom), F3 (two-finger swipe), all open | `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-ui-gestures-1 (two-finger Done), -2 (pinch-zoom), -3 (swipe starting on Done at 360 px) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/ui-gestures/` in the same commit.
