---
task: ci-caching
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/91
---

# Documentation update: ci-caching

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | no change: the "Continuous integration" paragraph about the caches was written in the task and matches the workflow | `dev-log.md` |
| `docs/ARCHITECTURE.md` | D243: the jar and browser caches, keys, `--with-deps` kept, no `fail-on-cache-miss` | `plan.md`, `test-report.md` |
| `docs/ROADMAP.md` | item 92 `ci-caching` done with PR 91; follow-up `ci-caching` removed; `e2e-ci-speed` corrected to about 1.5 minutes | `scope.md`, `test-report.md` |
| `docs/TECH_DEBT.md` | no change: no open items; review F1 was a nit with no action | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | no change: no known issues to record | `test-report.md` |

## Proposed standards changes

- GIT-2 has no `ci` commit type, so CI changes use `chore(ci)`; add a `ci` type if CI changes become frequent.

The task files move to `work/done/ci-caching/` in the same commit.
