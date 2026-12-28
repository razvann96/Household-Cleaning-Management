---
task: e2e-ci
artifact: test-report
round: 1
tested_commit: 64e7dc8
verdict: pass
---

# Test report: e2e-ci, round 1

## Environment

- Node v24.15.0 (CI uses 22), OpenJDK 21.0.13, Windows 11; Firestore, Auth and Storage emulators (local); branch not pushed, no GitHub run exists.

## Automated tests

- Clean install (`npm ci` in `api` and `web`), build, test, lint: API 266 passed, 0 failed, 0 skipped; web 548 passed (62 files), 0 failed; build ok; both lint commands report nothing.
- `git diff 6a63d1a HEAD -- . ':!work'` is empty (no code changed after the review).

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass (`yaml-lint` ok; `actionlint` not installed) |
| T2 | no run possible | not run: branch not pushed |
| T3 | no run possible | not run: no PR |
| T4 | no run possible | not run; `concurrency` checked in the file |
| T5 | no run possible | not run: needs push and the user's agreement |
| T6 | yes | pass (both lint commands clean) |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | E1 (file: triggers only `pull_request`/`push` on `main`) | pass (file level, accepted by the user) |
| R2 | E1 (`lint` job runs both lint commands after both `npm ci`); local lint run | pass (file level) |
| R3 | E1 (`build` job); local build | pass (file level) |
| R4 | E1 (`test` job, Java 21); local API and web tests | pass (file level) |
| R5 | E1 (`e2e` job: Java 21, `--with-deps chromium`, `timeout-minutes: 15`, no retry; `retries: 0` unchanged) | pass (file level) |
| R6 | E1 (Node 22 + npm cache, no `needs`, `contents: read`, `cancel-in-progress`) | pass (file level) |
| R7 | E1 (upload on `failure()` of `web/test-results/`), E2 (README) | pass (file level) |

The user chose to accept file-level verification for R1-R7. No GitHub run was observed.

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Read `ci.yml` against R1-R7 | each requirement is present | all present; action majors as in the plan | pass |
| E2 | Compare the README CI section with the workflow | job table matches | matches | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| The workflow has not run on GitHub yet; the first PR run is the real check of R1-R7 (T3, T4, T5 open) | low |

## Decision

pass: continue with task-gitops. Check the first CI run after the push.
