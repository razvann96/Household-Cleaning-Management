---
task: validation-on-blur-chore
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/87
---

# Documentation update: validation-on-blur-chore

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Blur-check feature row and manual step 39 now include the "Every N days" and first-due-day fields; removed "chore repeat fields check on Save only" | `scope.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Added D240 (blur checks in the chore dialog via `checkField`; selects have none) | `plan.md`, `scope.md` |
| `docs/ROADMAP.md` | Added item 88 as done with the pull request; removed the follow-up row `validation-on-blur-chore` | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | No change (no open items; review F1 was a nit with no action) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | No change (none recorded) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/<slug>/` in the same commit.
