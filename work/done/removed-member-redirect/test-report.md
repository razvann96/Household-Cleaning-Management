---
task: removed-member-redirect
artifact: test-report
round: 2
tested_commit: cb86e06
verdict: pass            # pass | fail
---

# Test report: removed-member-redirect, round 2

## Environment

- Node 24.15.0, OpenJDK 21.0.13.1, Windows 11 Pro 10.0.26300; Firebase emulators (Firestore, Auth, Storage) in memory, project `demo-household-cleaning`, with `seed:catalog`; API and Vite dev server started by the Playwright config (no `.env` files); Playwright headless Chromium, `ro-RO`, Europe/Bucharest; new emulator accounts per run (owner Ana, members Bianca and Cora)

## Automated tests

- Preconditions: review round 3 `approved` at `d76c223`; `git diff d76c223 HEAD -- . ':!work'` prints nothing
- Clean install (`npm ci` in both parts) and test command: API 251 passed, 0 failed, 0 skipped; web 390 passed, 0 failed, 0 skipped (52 files)
- Lint: no problems (api, web); build: passes

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`http.spec.js`) | pass |
| T2–T6 | yes (`householdExit.spec.js`) | pass |
| T7, T8 | yes (`MembersSettings.spec.js`) | pass |
| T9 | yes (`App.spec.js`) | pass |
| T10 | yes (`householdExit.spec.js` existing exit tests; `locales.spec.js`) | pass |
| F1 fix | yes (`TodayView.spec.js` "shows no Done error when the household changed during the request…" and the watcher test) | pass |
| — | all other specs | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T2; E1, E2 | pass |
| R2 | T3; E5 | pass |
| R3 | T2, T3, T9; E1, E2, E5 | pass |
| R4 | T7; E5 (403, the live answer; 404 by T7 only, as planned) | pass |
| R5 | T4; round 1 E3 (role 403), E4 (`PATCH /me` 403) | pass |
| R6 | T5; E2 (three 403s together) | pass |
| R7 | T6; E1 | pass |
| R8 | T9, T10; E1 (ro), E5 (en) | pass |

## Exploratory checks

Run as a temporary Playwright script through the real UI, API and emulators (one run, deleted afterwards). One browser context per user. Ana owns Casa A with a chore due today; Bianca owns Casa B with a chore due today and joins Casa A by invite. E3 and E4 were not rerun: round 2 and 3 changed only `TodayView.vue`, which they do not use; their round-1 results stand.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Bianca on Today of Casa A; Ana removes her; Bianca presses "Gata" on Casa A's chore (F1 retest) | Today of Casa B with Casa B's plan, notice, no error | `POST …/completions 403`, `GET /api/me 200`, `GET …/<Casa B>/plan/today 200`; URL `/`; one notice "Nu mai faci parte…", gone after its timeout; Casa B's chore shown, Casa A's gone; **no `plan-message` alert**, still none 3 s later | pass |
| E2 | Bianca rejoins, on Rooms; Ana removes her; Bianca opens a room | one exit to Today of Casa B with the notice | 403 on `…/rooms`, `…/chores` and the household; one `GET /api/me`, one plan load of Casa B; URL `/`; one notice; no alert | pass |
| E5 | Cora (no other household, EN) joins Casa A, opens Settings; Ana removes her; Cora confirms Leave | onboarding with the English notice; no dialog error | `DELETE …/members/<own uid> 403`, one `GET /api/me`; URL `/onboarding`; "You are no longer part of the household you were viewing."; dialog closed, no error; notice gone after its timeout | pass |
| E6 | Browser console during all checks | no app errors | only the browser's "Failed to load resource: 403" lines for the expected 403 answers; no page errors | pass |

The emulators ran in memory and stopped at the end of the run; the temporary script and `web/test-results/` were deleted; no listener on the test ports and no changed tracked file was left.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | F1 (round 1) fixed: E1 passes | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Pass: every test passes and every acceptance criterion is met; continue with task-gitops.
