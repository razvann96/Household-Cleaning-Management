---
task: ci-required-checks
artifact: review
round: 1
plan_version: 1
reviewed_commit: 09ca12d
verdict: approved
---

# Code review: ci-required-checks, round 1

## Reviewed

- `git diff main...09ca12d`: 4 code files (+99 / -1 lines), plus task files
- build: ok; test: 267 passed, 0 failed; lint: no problems (api and web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `498cf22` | 1. Fix the digest test | conforms; assertion searches all calls, still fails when "boom" is absent |
| 2 | `96ee79b` | 2. The ruleset file | conforms; matches the plan body, admin bypass `actor_id` 5 |
| 3 | `f1637c2` | 3. The apply script | conforms; the `cd` line is a justified, harmless addition; mode 100755 |
| 4 | `849febb` | 4. The consistency test | conforms; extra asserts (name, enforcement, jobs > 0) are sensible |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `scripts/apply-main-ruleset.sh:11` | The `sed` name extraction depends on the first `"name"` key being the ruleset's; T2 asserts `name` is `main`, so a reorder would be caught only indirectly | | none |

## Previous findings

Round 1: none.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F1 (nit, no action)

## Decision

approved: continue with task-testing. R6 and the live effect of R2-R5 stay manual (after merge).
