---
task: e2e-ci
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/88
---

# Documentation update: e2e-ci

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | no change: the "Continuous integration" section and the Smoke test pointer were added by the task itself | `dev-log.md` |
| `docs/ARCHITECTURE.md` | decision D241: the CI workflow, its four jobs, limits and failure artifact | `plan.md` |
| `docs/ROADMAP.md` | item 89 `e2e-ci` added as done with the pull request; the follow-up `e2e-ci` removed; follow-ups `ci-caching` and `ci-required-checks` added | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | no change: the task has no tech debt and `review.md` accepted none | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-e2e-ci-1: the workflow has not run on GitHub yet | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/e2e-ci/` in the same commit.
