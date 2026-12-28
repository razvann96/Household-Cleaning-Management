---
task: validation-on-blur
artifact: test-report
round: 1
tested_commit: 050b70e
verdict: pass
---

# Test report: validation-on-blur, round 1

## Environment

- Node v24.15.0, Windows 11, Firebase emulators (Firestore, Auth, Storage), headless Chromium via Playwright; no code changed since the reviewed commit `8ed2bd8` (`git diff 8ed2bd8 HEAD -- . ':!work'` is empty)

## Automated tests

- Clean install, build, tests, lint: web 542 passed, 0 failed (62 files); API 266 passed, 0 failed; build succeeded; lint (API and web) clean; e2e smoke passed

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes (existing Save tests) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1 | pass |
| R2 | T3 | pass |
| R3 | T4, E1 | pass |
| R4 | T5, E3 | pass |
| R5 | T2, E1, E5 | pass |
| R6 | T6, E2 | pass |
| R7 | T7, T1 | pass |
| R8 | T2, E4 | pass |
| R9 | T6, E6 | pass |

## Exploratory checks

Real browser (temporary Playwright script on the emulators, deleted afterwards).

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Onboarding: empty household name, blur; then "Casa", blur | Name error shows, then clears | Error "Numele trebuie să aibă între 1 și 60 de caractere." shown, then gone | pass |
| E2 | Chore dialog just opened, Tab from the empty title | Title error only | One error, title message shown | pass |
| E3 | Title "T", minutes `0`, blur | Only the minutes error | One error, minutes message | pass |
| E4 | Type in the minutes field without leaving it | Error unchanged | Still one error | pass |
| E5 | Minutes `5`, blur | Error gone | No errors | pass |
| E6 | Empty title blur, Escape, reopen | Reopened dialog is clean | No errors | pass |

The room and appliance dialogs were checked by unit tests T1-T3 only, not in the browser.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

pass: every test passes and every acceptance criterion is met. Continue with task-gitops.
