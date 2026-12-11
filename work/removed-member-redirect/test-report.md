---
task: removed-member-redirect
artifact: test-report
round: 1
tested_commit: 90e76b5
verdict: fail            # pass | fail
---

# Test report: removed-member-redirect, round 1

## Environment

- Node 24.15.0, OpenJDK 21.0.13.1, Windows 11 Pro 10.0.26300; Firebase emulators (Firestore, Auth, Storage) in memory, project `demo-household-cleaning`, with `seed:catalog`; API and Vite dev server started by the Playwright config (no `.env` files); Playwright headless Chromium, `ro-RO`, Europe/Bucharest; new emulator accounts per run (owner Ana, members Bianca and Cora)

## Automated tests

- Preconditions: review round 1 `approved` at `9705252`; `git diff 9705252 HEAD -- . ':!work'` prints nothing
- Clean install (`npm ci` in both parts) and test command: API 251 passed, 0 failed, 0 skipped; web 388 passed, 0 failed, 0 skipped (52 files)
- Lint: no problems (api, web); build: passes

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`http.spec.js` "passes an error answer and its path to a listener…") | pass |
| T2 | yes (`householdExit.spec.js` "on the membership 403 for the current household…") | pass |
| T3 | yes (`householdExit.spec.js` "sends a user with no household left to onboarding, with the notice") | pass |
| T4 | yes (`householdExit.spec.js` "ignores a role 403, another household's 403 and the 403 of PATCH /me") | pass |
| T5 | yes (`householdExit.spec.js` "runs one exit for several 403s that arrive together") | pass |
| T6 | yes (`householdExit.spec.js` "on Today, reloads the plan of the remaining household") | pass |
| T7 | yes (`MembersSettings.spec.js` "on a Leave answering 403…", "…404…") | pass |
| T8 | yes (`MembersSettings.spec.js` "on a Leave that fails otherwise…") | pass |
| T9 | yes (`App.spec.js` "shows the removed-member notice in Romanian, and in English after switching") | pass |
| T10 | yes (`householdExit.spec.js` two `exitHousehold` cases; `locales.spec.js`) | pass |
| — | all other specs | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T2; E1, E2 | fail (E1: the new household's Today keeps the failed action's error, F1) |
| R2 | T3; E5 | pass |
| R3 | T2, T3, T9; E1, E2, E5 | pass |
| R4 | T7; E5 (403, the live answer; 404 by T7 only, as planned) | pass |
| R5 | T4; E3 (role 403), E4 (`PATCH /me` 403) | pass |
| R6 | T5; E2 (three 403s together) | pass |
| R7 | T6; E1 | fail (plan reloaded, but under the stale error, F1) |
| R8 | T9, T10; E1 (ro), E5 (en) | pass |

## Exploratory checks

Run as a temporary Playwright script through the real UI, API and emulators (three runs, deleted afterwards). One browser context per user; a second tab of the owner for the stale-page check. Ana owns Casa A with a chore due today; Bianca owns Casa B and joins Casa A by invite.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Bianca on Today of Casa A; Ana removes her; Bianca presses "Gata" on the chore | Today of Casa B with Casa B's plan, notice, no error | `POST …/completions 403`, then `GET /api/me`, then `GET …/<Casa B>/plan/today`; URL `/`; one notice "Nu mai faci parte din gospodăria pe care o vedeai.", gone after its timeout; Casa B's plan shown, **but under the alert "Treaba nu a putut fi marcată. Nu ai permisiunea să faci asta."** (seen in two runs, once the plan had loaded) | fail |
| E2 | Bianca rejoins, on Rooms; Ana removes her; Bianca opens a room | one exit to Today of Casa B with the notice | 403 on `…/rooms`, `…/chores` and the household; one `GET /api/me`, one plan load of Casa B; URL `/`; notice; no alert | pass |
| E3 | Bianca rejoins; Ana hands her the ownership; Ana's stale tab removes Bianca | role 403 shown in the dialog; no exit | "Membrul nu a putut fi eliminat. Nu ai permisiunea să faci asta."; URL `/settings`; no notice; no `GET /api/me` | pass |
| E4 | Bianca (ownership handed back to Ana) switches to Casa B; Ana removes her from Casa A; Bianca picks Casa A in the stale switcher | `PATCH /me` 403 keeps the switcher's error; no exit | "Nu am putut schimba gospodăria. Nu ai permisiunea să faci asta."; only `PATCH /api/me 403`; stays on Casa B; no notice | pass |
| E5 | Cora (no other household, EN) joins Casa A, opens Settings; Ana removes her; Cora confirms Leave | onboarding with the English notice; no dialog error | `DELETE …/members/<own uid> 403`, one `GET /api/me`; URL `/onboarding`; "You are no longer part of the household you were viewing."; dialog closed, no error; notice gone after its timeout | pass |
| E6 | Browser console during all checks | no app errors | no console or page errors | pass |

The emulators ran in memory and stopped at the end of each run; the temporary script and `web/test-results/` were deleted; no running process and no changed tracked file was left.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| F1 | After the removal exit from Today, the new household's Today still shows the error of the action that got the 403 ("Treaba nu a putut fi marcată. Nu ai permisiunea să faci asta."): the user is told they lack permission in a household where they have it. `TodayView`'s `message` is set by `onRecord`'s `catch` and is not cleared by the exit (the forced replace keeps the view mounted). User decision (2026-12-11): fix in this task | E1: B in households H and H2, current H, on Today with a chore of H; A removes B; B presses "Gata" on that chore | major (misleading message) |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Fail: back to task-development to fix F1; every other criterion is met.
