---
task: completions-undo
artifact: test-report
round: 1
tested_commit: 19bedc5
verdict: pass            # pass | fail
---

# Test report: completions-undo, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro (10.0.26300), OpenJDK 21.0.13.1 (Temurin); Firebase emulators (Firestore 8080, Auth 9099, project `demo-household-cleaning`), started in memory without import or export; `api/.env` from `.env.example`, temporary; demo data from `npm --prefix api run seed`

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build (`web/`: built) and test command: API 125 passed, 0 failed, 0 skipped; web 71 passed, 0 failed, 0 skipped

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (assertions in "POST /completions with done records…" and "…for a day before lastDoneAt only records the completion") | pass |
| T2 | yes ("DELETE /completions/:completionId of a done, skipped or postponed completion restores the schedule and the minutes") | pass |
| T3 | yes ("…of an older completion keeps the newer schedule, in stack order restores it") | pass |
| T4 | yes ("…after a PATCH of the due day keeps the patched schedule") | pass |
| T5 | yes ("…of a seed completion keeps the schedule and never makes minutes negative") | pass |
| T6 | yes ("…of a deleted chore's completion removes it and its minutes") | pass |
| T7 | yes ("…refuses an unknown, foreign or malformed ID, missing token and outsider and changes nothing") | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1 | pass |
| R2 | T2, E2, E3 | pass |
| R3 | T3, T4, E4, E5, E6 | pass |
| R4 | T2, T5, E2, E7 | pass |
| R5 | T5, E7 | pass |
| R6 | T6, E8 | pass |
| R7 | T7, E9, E10 | pass |

## Exploratory checks

With curl against `demo-apartment`; stored documents read through the emulator's REST API (owner token).

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `demo-apartment-1` POSTs `done` on `kitchen--stove-wipe` | 201, `Location` `.../completions/kitchen--stove-wipe--2026-12-06`; stored `applied` = the chore's new `lastDoneAt`/`nextDueAt`; response without `applied`/`previous` | as expected; `applied` {15:03:47Z, 12-08T22:00Z} equals the chore; month stats `demo-apartment-1: 5` | pass |
| E2 | `demo-apartment-2` DELETEs the `Location` of E1, then again | 204, no body; completion gone; chore back to `previous`; minutes back; second call 404 | 204, 0 bytes; completion 404; chore 11-28T19:58Z / 11-30T22:00Z (the values before E1); stats 0; second 404 `Completion not found` | pass |
| E3 | `skipped` on `bathroom--bathroom-wipe-sink`, `postponed` until +5 on `hallway--hallway-mop-floor`; DELETE each | stored `applied` = `{ nextDueAt }`; after DELETE both fields as before the POST | as expected for both | pass |
| E4 | `done` yesterday (A) then today (B) on `office--office-disinfect-keyboard`; DELETE A, then B | after A: B's schedule kept; after B: A's schedule | as expected (B 12-06/12-19, then A 12-05T10:00Z/12-18) | pass |
| E5 | `done` on `bedroom--radiators-dust`, `PATCH` `dueOn` +3, DELETE | 204; `nextDueAt` stays day +3, `lastDoneAt` stays the done's | as expected | pass |
| E6 | `done` on `kitchen--kitchen-wipe-counters`, `PATCH` household `timezone` to `America/New_York`, DELETE; time zone set back | 204; the schedule rewritten by the time zone change stays | the change rewrote both fields (05:00Z); after DELETE unchanged | pass |
| E7 | DELETE seed completion `balcony--balcony-mop-floor--2026-11-04` (`demo-apartment-2`, 8 minutes, no `applied`/`previous`, no stats for 2026-11) as `demo-apartment-1` | 204; chore unchanged; `stats/2026-11` (month of the ID) `demo-apartment-2: 0` | as expected | pass |
| E8 | `done` on `balcony--balcony-mop-floor` (15 minutes), DELETE the chore, then DELETE the completion | 204; completion gone, chore stays gone, minutes back to 0 | as expected | pass |
| E9 | With a fresh `done` on `kitchen--fridge-wipe-shelves`: unknown ID (other day), the ID under `kitchen--stove-wipe`, `x`, `…--2026-13-40`, unknown chore, unknown household, no token, forged token, `demo-studio-1` (outsider) | 404 `Completion not found` ×5, 404 `Household not found`, 401, 401, 403; nothing changed | as expected; chore, completion and stats equal the baseline afterwards | pass |
| E10 | The real DELETE of E9, then a second | 204, then 404; chore back to `previous`, stats 0 | as expected | pass |
| E11 | DELETE with a JSON body (`{"applied":{}}`) | body ignored | 404 for an unknown completion, as without a body; a malformed JSON body answers 400 from the app-wide parser, like the existing chore DELETE | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

pass: continue with task-gitops.
