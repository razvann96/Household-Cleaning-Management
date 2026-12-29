---
task: onboarding-exclusions
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/93
---

# Documentation update: onboarding-exclusions

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | `POST /api/households` row: the optional `exclude` (shape, cascade, 400 cases) and the task in the Since column | `scope.md`, `pr.md` |
| `docs/ARCHITECTURE.md` | D245: `exclude` filtered in the pure `buildNewHousehold`, unknown IDs and an empty home a 400 | `scope.md`, `review.md` |
| `docs/ROADMAP.md` | item 94 added as done with the pull request; the backlog row `onboarding-exclusions` removed; `onboarding-tick-list` stays as the follow-up | `scope.md` |
| `docs/TECH_DEBT.md` | no change: no open items, no debt accepted in the review | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | no change: nothing to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/onboarding-exclusions/` in the same commit.
