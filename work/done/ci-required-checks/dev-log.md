---
task: ci-required-checks
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: ci-required-checks

## Increment 1: plan step "1. Fix the digest test (R8)"

- Commit: `498cf22` test(digest): find the logged error among all calls
- Changes: `api/test/digest.test.js`: the assertion searches all `console.error` calls for "boom" instead of reading the first one
- Decisions: none
- Tests: T1 (existing, modified): the failed run is logged; an `ExperimentalWarning` before it no longer matters
- Review focus: the assertion still fails when "boom" is never logged (checked by hand with `/never/`: 1 failed, then reverted)
- Deviation from the plan: none

## Increment 2: plan step "2. The ruleset file (R1-R5)"

- Commit: `96ee79b` chore(ci): add main branch ruleset
- Changes: `.github/rulesets/main.json`: ruleset body as in the plan, Prettier-formatted
- Decisions: none
- Tests: covered by T2 (increment 4)
- Review focus: field names against the GitHub rulesets API; `actor_id` 5 is the Admin role
- Deviation from the plan: none. Field names were not re-checked online; they follow the plan, which the critique verified

## Increment 3: plan step "3. The apply script (R6)"

- Commit: `f1637c2` chore(ci): add script to apply the main ruleset
- Changes: `scripts/apply-main-ruleset.sh`: create-or-update by name through `gh api`, mode 100755
- Decisions: added `cd "$(dirname "$0")/.."` so it works from any directory
- Tests: `bash -n` passes; not run against GitHub (agent must not change repository settings)
- Review focus: the `sed` name extraction, the `--jq` filter, the two branches
- Deviation from the plan: the `cd` line, harmless

## Increment 4: plan step "4. The consistency test (R7)"

- Commit: `849febb` test(ci): check ruleset against ci.yml jobs
- Changes: `api/test/main-ruleset.test.js`: one test
- Decisions: also asserts `name` is `main` and `enforcement` is `active` (critique suggestion), and that `ci.yml` has at least one job
- Tests: T2: check names equal the job IDs; strict policy; PR rule with 0 approvals; deletion and non_fast_forward; ref `refs/heads/main`; bypass actor
- Review focus: the job-ID regex on `ci.yml`
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 267 passed, 0 failed |
| lint: `npm --prefix api run lint` | no problems |
| syntax: `bash -n scripts/apply-main-ruleset.sh` | ok |

## Notes for testing

- R6 and the live effect of R2-R5 are manual: after merge, `bash scripts/apply-main-ruleset.sh` twice (expect "created", then "updated"); needs `gh` with admin rights. Not run by the agent.
- `shellcheck` was not run (not checked for availability).
