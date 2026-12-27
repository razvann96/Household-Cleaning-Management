---
task: room-chores-sort
artifact: test-report
round: 1
tested_commit: 2dc5169
verdict: pass
---

# Test report: room-chores-sort, round 1

## Environment

- Node v24.15.0, Windows 11, web only (Vitest with jsdom); no Firestore, Auth or API involved. `web/.env.local` and the emulators were not set up.

## Automated tests

- Clean install (`npm ci`), build and test: 528 passed, 0 failed, 0 skipped (62 files). The first, cold run had 1 failed test that I did not capture; the four full reruns after it all passed (528/528), and `RoomView.spec.js` passed 3 more times (58/58).
- Lint (oxlint, eslint, prettier): no problems. Build: succeeded.
- No code changed after the reviewed commit `fbac298` (the diff outside `work/` is empty).

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T2 | pass |
| R2 | T3 | pass |
| R3 | T1, T2 | pass |
| R4 | T3 | pass |
| R5 | T1, T4 | pass |
| R6 | T5, T6 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Full suite rerun 4 times, `RoomView.spec.js` 3 times | stable | all green | pass |

Not done: using the Room page in a real browser. It needs Firebase configuration and the emulators (Java), which this checkout does not have. The page behavior is covered by the mounted-component tests with a real router (T2–T5).

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| One unidentified test failed once in the first cold full run (after `npm ci`, 84 s) and never again in 7 later runs; probably a timing flake under load | low |

## Decision

pass: continue with task-gitops.
