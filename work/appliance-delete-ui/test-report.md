---
task: appliance-delete-ui
artifact: test-report
round: 2
tested_commit: b8778c3
verdict: pass            # pass | fail
---

# Test report: appliance-delete-ui, round 2

## Environment

- Node.js 24.15.0, npm; Windows 11 Pro; JDK 21.0.13; Firestore and Auth emulators (project `demo-household-cleaning`, in memory) for the API suite
- Since round 1 (`f900f25`) only `web/src/views/__tests__/SignInView.spec.js` changed (`git diff f900f25 b8778c3 -- . ':!work'`); no production code changed, so the round-1 exploratory checks E1–E10 still apply and were not rerun (AGENTS.md rule 8)

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), build: built (existing chunk-size warning), lint (api, web): no problems
- API: 143 passed, 0 failed, 0 skipped. The first run hung in `test/seed-demo.test.js` for over 10 minutes (output piped through `Select-String`); stopped, rerun with the output to a file: passed in 10 s. Not reproduced; see known issues
- Web: 109 passed, 0 failed, 0 skipped (F1 of round 1 now passes)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`rooms.spec.js`) | pass |
| T2 | yes (`RoomView.spec.js`, "…with Rename and Delete…") | pass |
| T3 | yes, without the focus assertion (dev log, increment 5) | pass; focus checked in round 1, E2 |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E4 (round 1) | pass |
| R2 | T2, E1 (round 1) | pass |
| R3 | T3, E2, E3, E9 (round 1) | pass |
| R4 | T3, E4 (round 1) | pass |
| R5 | T4, E5 (round 1) | pass |
| R6 | T5, E6, E7 (round 1) | pass |
| R7 | T6, E8 (round 1) | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1–E10 | as in round 1 (chip menu, delete dialog and focus, Enter, cascade delete, 409, 404, network failure, add with a slow reload, 360 px, RO texts) | as in round 1 | not rerun: production code unchanged since round 1, where all passed | pass (round 1) |
| E11 | `SignInView.spec.js` in the whole web suite after a clean install (round-1 F1) | passes | passes | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

Round 1 F1: fixed by `6a0e16f`.

## Known issues to record

| Description | Severity |
| --- | --- |
| The API suite hung once in `test/seed-demo.test.js` (no output for over 10 minutes, emulators up); the rerun passed in 10 s. Not reproduced; the cause (the test or the output pipe) is unknown. Outside this task: the API is untouched | minor |

## Decision

Pass: the whole suite passes (API 143, web 109), every plan test exists and passes, and every acceptance criterion is met.
