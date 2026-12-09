---
task: e2e-smoke
artifact: test-report
round: 1
tested_commit: d29087d
verdict: fail            # pass | fail
---

# Test report: e2e-smoke, round 1

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13, Windows 11 Pro 10.0.26300; Firebase emulators (Firestore, Auth, Storage) from `firebase-tools` 15.38.1, project `demo-household-cleaning`; Playwright 1.65.2 with headless Chromium (`chromium_headless_shell-1255`); Internet access (TD-e2e-smoke-1)
- No `api/.env`, `web/.env.local` or `emulator-data/` in this checkout before the tests; created only for E3–E5 and removed afterwards

## Automated tests

- Clean install (`install`), `build`: ok; `lint`: no problems
- `test`: API 207 passed, 0 failed, 0 skipped (first run hung in `test/seed-demo.test.js` for 10 min and was stopped, see Known issues; the rerun passed in 16 s); web 249 passed in 34 files, 0 failed, none from `e2e/`
- `test:e2e`: 10 runs, 6 passed, 4 failed (F1)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | fail: passes in 6 of 10 runs; 1 failure at this step (F1b) |
| T2 | yes | pass when reached |
| T3 | yes | fail: 1 failure at this step (F1c) |
| T4 | yes | fail: 2 failures at this step (F1a) |
| T5 | yes | pass (456 passed; Vitest lists no `e2e/` file) |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | E1, E2, E6, E7 | fail: the command starts and stops everything and fails clearly on taken ports, but exits non-zero in 4 of 10 runs with no defect in the app (F1) |
| R2 | T1, E1 | fail: flaky (F1b) |
| R3 | T2, E1 | pass |
| R4 | T3, E1 | fail: flaky (F1c), and the test can save a wrong title and minutes (F1a) |
| R5 | T4, E1 | fail: flaky (F1a) |
| R6 | E3, E4, E5 | pass: `emulator-data/` unchanged and wrong `.env` files ignored; the failures in E3/E4 are the same as F1 without the files (E2) |
| R7 | T5, E8 | pass |
| R8 | | not verified: the README "Usage" section is written in task-doc-updates (scope, plan) |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `npm --prefix web run test:e2e`, nothing else running | exit 0 | 1 passed in 13 s, exit 0; emulators, API and Vite stopped, ports free | pass |
| E2 | `test:e2e` 9 more times, same setup (no `.env` files in 6 runs, wrong ones in 3) | exit 0 every time | 5 passed, 4 failed at three different steps (F1); one passing run took 1.5 min instead of 13 s | fail |
| E3 | temporary `emulator-data/marker.txt`, `api/.env` with `PORT=3999`, `wrong-project`, emulator hosts `127.0.0.1:1`/`:2`, a missing key path; `web/.env.local` with a wrong API key, project and emulator hosts; run `test:e2e` | passes, `emulator-data/` unchanged | failed at the popup (F1b); `emulator-data/` file times unchanged | fail (F1) |
| E4 | E3 setup, run twice more | passes | run 1 failed (F1a), run 2 passed (1.5 min) | fail (F1) |
| E5 | `emulator-data/` after E3, E4 | unchanged, nothing added | same file, same times, nothing added | pass |
| E6 | `test:e2e` with a real API (`node src/server.js`) on port 3000 | fails at once with a clear message | exit 1 after 10 s: `http://localhost:3000/api/health is already used` | pass |
| E7 | `test:e2e` with a listener on 127.0.0.1:9099 | fails with the emulators' port message | exit 1: `Port 9099 is not open on 127.0.0.1, could not start Authentication Emulator` | pass |
| E8 | `lint`; Vitest output | lint quiet; no `e2e/` file collected | no problems; 34 files, none under `e2e/` | pass |
| E9 | `test:e2e` with a raw TCP listener (not HTTP) on 127.0.0.1:3000 | fails with a clear message | hung for over 5 min with no output after `Running script`; stopped by hand | fail (Known issues) |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| F1 | The smoke test is flaky: 4 of 10 runs failed at three different steps; the app works in every failed run (sub-items below) | run `npm --prefix web run test:e2e` about 5 times | major |
| F1a | 2 runs: the "1" for `chore-minutes` lands in the title field. The trace shows `POST …/chores` with `"title":"Smoke 17968366009911","minutes":15`, so the snackbar reads `Smoke 17968366009911: gata` and `toContainText("Smoke 1796836600991: gata")` fails. Lead: `chore-title` has `autofocus` (`web/src/components/ChoreFormDialog.vue:129`), which can take the focus back after the dialog's open transition while the test already fills the next field. Also, `getByRole("button", { name: "Gata: <title>" })` matches by substring, so it clicked the wrong-titled row; `exact: true` would make the failure point at the dialog | `smoke.spec.js:39–41`, `:53` | major |
| F1b | 1 run: after `#add-account-button` in the emulator popup, `#email-input` stays hidden until the 120 s timeout; the trace shows the popup's unpkg, Google Fonts and `apis.google.com` loads succeeding | `smoke.spec.js:22–23` | major |
| F1c | 1 run: after the first room card is clicked, `add-chore` never appears (120 s timeout); no trace kept (a later run overwrote `test-results/`) | `smoke.spec.js:37–38` | major |

## Known issues to record

| Description | Severity |
| --- | --- |
| `api/test/seed-demo.test.js` hung again for 10 min (emulators up, output piped through `tail`); the rerun passed in 16 s. Same as KI-appliance-delete-ui-1, KI-history-infinite-scroll-1, KI-pwa-install-2 | minor (test reliability) |
| `test:e2e` hangs with no message when port 3000 is held by something that accepts TCP but never answers HTTP (Playwright's URL probe waits); a real server on the port fails at once (E6) | low |

## Decision

fail: back to task-development for F1 (F1a has a reproducible cause in the trace; F1b and F1c need a trace from a failing run). R8 is checked after task-doc-updates.
