---
task: validation-on-blur-chore
artifact: test-report
round: 1
tested_commit: bb45939
verdict: pass
---

# Test report: validation-on-blur-chore, round 1

## Environment

- Node v24.15.0, Windows 11, Chromium (Playwright, locale ro-RO), Firebase Auth/Firestore/Storage emulators (demo project, in memory), Vite dev server and API started by Playwright

## Automated tests

- Clean install (`npm --prefix web ci`), build, test and lint: 548 passed, 0 failed, 0 skipped (62 files); build ok; lint no problems. The API is untouched and was not rerun.
- No code changed after the reviewed commit (`git diff 195d07d HEAD -- . ':!work'` is empty).

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes (existing Save tests) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E2 | pass |
| R2 | T2, E4, E5, E6 | pass |
| R3 | T1, E2, E3 | pass |
| R4 | T3, E7 | pass |
| R5 | T4, E8 | pass |
| R6 | T2, E3 | pass |

## Exploratory checks

Real app in Chromium against the emulators, new account and household, chore dialog of the first room.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Leave the empty title | title error | title error shown | pass |
| E2 | Repeat "after N days", `0` in days, Tab | days error, title error stays, no request | both invalid, no POST | pass |
| E3 | Type `3` in days (no blur), then Tab | error unchanged while typing; after blur days clears, title error stays | as expected | pass |
| E4 | More options, due `2020-01-01`; before blur, then blur | no error before; error after | as expected (past-day message) | pass |
| E5 | Clear the due day, blur | no error | none | pass |
| E6 | Past due day, click the minutes field | due error (real-browser blur) | error shown | pass |
| E7 | Repeat "once", pass over title and minutes | no days field, no days error | as expected | pass |
| E8 | `0` in days, press Save | error, no request | error, no POST | pass |

Note: Tab inside a Chromium date input moves between its day, month and year segments, so it does not blur the field; clicking away or leaving the last segment does (E6). This is native behavior.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

pass: continue with task-gitops. Temporary spec and data removed; emulators stopped.
