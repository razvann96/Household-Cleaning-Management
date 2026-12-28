---
task: ci-required-checks
artifact: pr
branch: ci-required-checks
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/89
---

# chore(ci): require CI checks on main through a ruleset

## Summary

Adds a versioned GitHub ruleset for `main`: changes only through a pull request whose `lint`, `build`, `test` and `e2e` jobs passed on an up-to-date branch; no deletion or force-push; the repository admin can bypass. A script applies it with `gh api`, and a test keeps the check names equal to the job IDs in `ci.yml`. Also fixes the flaky digest scheduler test that failed CI on Node's `ExperimentalWarning`.

## Changes

- `api/test/digest.test.js`: finds the "boom" error among all `console.error` calls instead of the first one (R8)
- `.github/rulesets/main.json`: the ruleset (status checks with strict policy, pull request with 0 approvals, deletion, non-fast-forward, admin bypass)
- `scripts/apply-main-ruleset.sh`: creates the ruleset or updates it by name, so a second run changes nothing
- `api/test/main-ruleset.test.js`: checks the JSON against the job IDs of `ci.yml`

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual, after merging (needs `gh auth login` with admin rights): run `bash scripts/apply-main-ruleset.sh` twice; expect "created ruleset main", then "updated ruleset main (id ...)". The agent did not apply the ruleset; the script logic was checked with a stubbed `gh`.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- ci-caching: speed up the CI jobs with dependency caching
