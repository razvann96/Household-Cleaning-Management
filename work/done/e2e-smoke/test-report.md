---
task: e2e-smoke
artifact: test-report
round: 2
tested_commit: 459da72
verdict: pass            # pass | fail
---

# Test report: e2e-smoke, round 2

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13.1, Windows 11 Pro 10.0.26300; Firebase emulators (Firestore, Auth, Storage) from `firebase-tools` 15.38.1, project `demo-household-cleaning`; Playwright 1.65.2 with headless Chromium; Internet access (TD-e2e-smoke-1)
- Azure VPN client app running, no VPN adapter up (dev log, increment 8)
- No `api/.env`, `web/.env.local` or `emulator-data/` in this checkout; created only for E2/E3 and removed afterwards

## Automated tests

- Clean install (`install`), `build`: ok; `lint`: no problems
- `test`: API 207 passed, 0 failed, 0 skipped; web 249 passed in 34 files, 0 failed, none from `e2e/`
- `test:e2e`: 15 runs (E1, E2), 15 passed, 12–15 s each in Playwright

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass (15 of 15) |
| T2 | yes | pass (15 of 15) |
| T3 | yes | pass (15 of 15) |
| T4 | yes | pass (15 of 15) |
| T5 | yes | pass (456 passed; Vitest lists no `e2e/` file) |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | E1, E4, E5, E6 | pass |
| R2 | T1, E1 | pass |
| R3 | T2, E1 | pass |
| R4 | T3, E1 | pass |
| R5 | T4, E1 | pass |
| R6 | E2, E3 | pass |
| R7 | T5, E7 | pass |
| R8 | | not verified: the README "Usage" section is written and checked in task-doc-updates (scope, plan); the user accepted pass with R8 deferred |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `npm --prefix web run test:e2e` 10 times in a row, nothing else running | exit 0 each time; servers stopped | 10 passed, exit 0, 21–26 s per run; no listener on 3000, 5173, 8080, 9099, 9199 after each run | pass |
| E2 | temporary `emulator-data/marker.txt` (old timestamps), `api/.env` with `PORT=3999`, `wrong-project`, emulator hosts `127.0.0.1:1`/`:2`, a missing key path; `web/.env.local` with a wrong API key, project and emulator hosts; `test:e2e` 5 times | 5 passes | 5 passed, exit 0 | pass |
| E3 | `emulator-data/` listing before and after E2 | unchanged, nothing added | identical listing and timestamps | pass |
| E4 | `test:e2e` with the API (`node src/server.js`) on port 3000 | fails at once with a clear message | exit 1: `http://localhost:3000/api/health is already used` | pass |
| E5 | `test:e2e` with a listener on 127.0.0.1:9099 | fails with the emulators' port message | exit 1: `Port 9099 is not open on 127.0.0.1, could not start Authentication Emulator` | pass |
| E6 | temporary failing spec `web/e2e/tmp-fail.spec.js` next to the smoke spec, `test:e2e` | non-zero exit | `1 failed`, `1 passed`, exit 1; ports free; spec and `test-results/` removed | pass |
| E7 | `lint`; Vitest output | lint quiet; no `e2e/` file collected | no problems; 34 files, none under `e2e/` | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

Round 1 failures: F1a fixed (`af5b4dd`), F1b fixed (`116b480`), F1c traced to the VPN client (dev log, increment 8); none seen in the 15 runs above.

## Known issues to record

| Description | Severity |
| --- | --- |
| `api/test/seed-demo.test.js` hung for 10 min in round 1 (the rerun passed in 16 s); it passed at once in this round. Same as KI-appliance-delete-ui-1, KI-history-infinite-scroll-1, KI-pwa-install-2 | minor (test reliability) |
| `test:e2e` hangs with no message when port 3000 is held by something that accepts TCP but never answers HTTP (Playwright's URL probe waits); a real server on the port fails at once (E4) | low |
| While a VPN client (Azure VPN here) is connected, about 1 `test:e2e` run in 35 loses a local connection (dev log, increment 8; review F4) | low |

## Decision

pass: continue with task-gitops. R8 is checked in task-doc-updates.
