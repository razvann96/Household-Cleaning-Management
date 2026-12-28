---
task: validation-on-blur-settings
artifact: test-report
round: 1
tested_commit: 524753e
verdict: pass
---

# Test report: validation-on-blur-settings, round 1

## Environment

- Node v24.15.0, Windows 11, Firebase emulators (Firestore, Auth, Storage) in memory; headless Chromium (Playwright) against the API and the Vite dev server, locale ro-RO.

## Automated tests

- Clean install (`npm ci`, api and web), build, test and lint: web 545 passed, 0 failed, 0 skipped (62 files); api 266 passed, 0 failed, 0 skipped; build ok; lint clean; e2e smoke 1 passed.
- No code changed since the reviewed commit (`git diff 587137b HEAD -- . ':!work'` is empty).

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes (existing Save tests) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1 | pass |
| R2 | T3, E6 | pass |
| R3 | T4, E7 | pass |
| R4 | T2, E2 | pass |
| R5 | T5, E8 | pass |
| R6 | T6, E5, E9 | pass |
| R7 | T2, E3 | pass |
| R8 | E4 (no unit test, as planned) | pass |

## Exploratory checks

Real app in Chromium on the emulators, temporary account and household (spec deleted afterwards). `PATCH /api/me` requests were counted.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Monday minutes `601`, tab away | minutes error shown, no request | "Introdu minute întregi, de la 0 la 600.", 0 PATCH | pass |
| E2 | Tuesday `45`, tab away | Monday error stays, Tuesday none | as expected | pass |
| E3 | Type into Monday without leaving; then `30` and blur | error unchanged while typing; cleared on blur | as expected | pass |
| E4 | Switch Wednesday off | field disabled, no error | as expected | pass |
| E5 | Monday `700`, Save | error shown, no request | as expected, 0 PATCH | pass |
| E6 | Empty digest time, blur; then `08:00`, blur | error, then cleared | as expected | pass |
| E7 | Quiet hours on, empty To, blur | only To in error state, From not | as expected | pass |
| E8 | To = From (22:00), blur; then Save | no `quietHours` error on blur; shown on Save | as expected | pass |
| E9 | Save with From = To | nothing sent | PATCH count unchanged | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

pass: continue with task-gitops. Every test passes and every acceptance criterion is met.
