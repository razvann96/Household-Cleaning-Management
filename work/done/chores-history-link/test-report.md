---
task: chores-history-link
artifact: test-report
round: 1
tested_commit: 84ea994
verdict: pass
---

# Test report: chores-history-link, round 1

## Environment

- Node v24.15.0, Windows 11, JDK 21; Firebase emulators (Firestore, Auth, Storage), API and Vite dev server started by Playwright; headless Chromium at 360 px width.

## Automated tests

- Clean install, build, web tests: 535 passed, 0 failed, 0 skipped (62 files); lint: no problems; build: ok
- API tests: 266 passed on the second and third run; the first run had 1 failure that did not repeat (see known issues)
- No code changed after the reviewed commit `bf2e419` (`git diff bf2e419 HEAD -- . ':!work'` is empty)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1 | pass |
| R2 | T2, E1, E2 | pass |
| R3 | T1, T3, E1 (height 44 px, RO text "Istoric") | pass |
| R4 | T4, T5, E3 | pass |

## Exploratory checks

Temporary Playwright script (deleted afterwards), new account and household, one chore created through the UI.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Open `/chores` at 360x740 | Row has History link, at least 44 px high, no horizontal overflow | link text "Istoric", height 44 px, `href` `/history?choreId=<id>`, no overflow | pass |
| E2 | Click the link | History opens filtered to the chore | URL `/history?choreId=living-room--curtains-vacuum` | pass |
| E3 | Open a Room page | No `chore-history-link` | 0 links | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| One API test failed in the first `npm --prefix api test` run (cold emulators) and passed in two reruns; not related to this web-only change and not identified | low |

## Decision

pass: continue with task-gitops.
