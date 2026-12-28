---
task: ci-required-checks
artifact: test-report
round: 1
tested_commit: 4061266
verdict: pass
---

# Test report: ci-required-checks, round 1

## Environment

- Node v24.15.0, Windows 11, Firestore and Auth emulators (JDK 21); GitHub not contacted (`gh` replaced by a stub in E2)

## Automated tests

- Clean install, build and test: api 267 passed, 0 failed, 0 skipped; web 548 passed (62 files), 0 failed; web build ok
- Lint (api and web): no problems
- No code changed after the reviewed commit `09ca12d` (`git diff 09ca12d HEAD -- . ':!work'` is empty)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 (`digest.test.js`) | yes | pass |
| T2 (`main-ruleset.test.js`) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T2 | pass |
| R2 | T2 (static: four checks equal `ci.yml` job IDs, strict); live effect not verified | pass (static) |
| R3 | T2 (static: `pull_request` rule, 0 approvals); live effect not verified | pass (static) |
| R4 | T2 (static: `deletion`, `non_fast_forward`); live effect not verified | pass (static) |
| R5 | T2 (static: RepositoryRole 5, always) | pass (static) |
| R6 | E1, E2 (stubbed `gh`: "created" then "updated", POST then PUT) | pass (logic) |
| R7 | T2 | pass |
| R8 | T1; negative check recorded in the dev log (`/never/` fails) | pass |

The live GitHub effect of R2-R6 is outside the agent's remit by scope ("the user runs the script once, after the merge"); the plan treats it as a manual post-merge check, so it does not block the verdict.

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `bash -n scripts/apply-main-ruleset.sh` | no syntax error | ok (`shellcheck` not installed) | pass |
| E2 | Run the script twice with a stub `gh` (empty list, then id 42) | 1st: POST, "created ruleset main"; 2nd: PUT `rulesets/42`, "updated ruleset main (id 42)" | as expected | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| Live effect of the ruleset is unverified until the user runs `bash scripts/apply-main-ruleset.sh` twice after merge (expect "created", then "updated") | info |

## Decision

pass: continue with task-gitops.
