---
task: ci-required-checks
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/89
---

# Documentation update: ci-required-checks

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Continuous integration: the jobs are required checks through the ruleset; how to apply it and keep job IDs and ruleset in step | `scope.md`, `pr.md` |
| `docs/ARCHITECTURE.md` | D242: the ruleset, the apply script and the name-parity test, with reasons | `plan.md` |
| `docs/ROADMAP.md` | Item 90 `ci-required-checks` added as done with the pull request; the follow-up row removed | `scope.md` |
| `docs/TECH_DEBT.md` | No change: no open items, review F1 was a nit with no action | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-ci-required-checks-1: the live effect is unverified until the script is run twice after the merge | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/ci-required-checks/` in the same commit.
