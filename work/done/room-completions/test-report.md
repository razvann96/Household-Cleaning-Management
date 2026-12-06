---
task: room-completions
artifact: test-report
round: 1
tested_commit: 0ef293a
verdict: pass            # pass | fail
---

# Test report: room-completions, round 1

## Environment

- Node.js v24.15.0, OpenJDK 21.0.13 (Temurin), Windows 11 Pro 10.0.26300
- Firestore and Auth emulators (firebase-tools from `api` devDependencies), project `demo-household-cleaning`, in memory (no import or export); `api/.env` from `api/.env.example` for the exploratory checks only, deleted afterwards
- No code change after the reviewed commit `712ebd3` (`git diff 712ebd3 HEAD -- . ':!work'` empty)

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), build: web build passes
- API (`npm --prefix api test`): 134 passed, 0 failed, 0 skipped
- Web (`npm --prefix web run test:unit -- --run`): 71 passed, 0 failed (17 files)
- Lint (api and web): no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |
| T9 | yes | pass |
| `completions-api.test.js` (existing) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, S1 | pass |
| R2 | T2, E1, E9 | pass |
| R3 | T1, S1 | pass |
| R4 | T3, T4, E1, S2 | pass |
| R5 | T5, E2, E3, S2 | pass |
| R6 | T1, T2, S1, S2, S4 | pass |
| R7 | T6, E4, S3 | pass |
| R8 | T7, E5, E8 | pass |
| R9 | T8, E6, E8 | pass |
| R10 | T9, E7, E8 | pass |

## Exploratory checks

Seeded `demo-apartment` (`run seed:catalog`, `run seed`), the API on 3000, tokens from `run token`; today 2026-12-06 in the household's time zone.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | member 1 POSTs kitchen: stove-wipe (5 min, every 3 days) done, wipe-counters (5 min, daily) done, mop-floor (7 days) skipped, `minutes: 25`, plus an unknown field | 201, no `Location`, 25 split equally with the tie to the first; skip 0 min, `nextDueAt` today + 7, `lastDoneAt` kept; no `previous`/`applied` | 201, no `Location`, 13 / 12 / 0; next due +3, +1, +7 local days; mop-floor `lastDoneAt` 2026-11-27 kept; unknown field ignored; no `previous`/`applied` | pass |
| E2 | member 2 POSTs the same list again | 200, empty `completions` and `chores`, all three in `skipped` | as expected | pass |
| E3 | member 2 POSTs stove-wipe (done today) and dishwasher-descale, `minutes: 12` | 201, only the new chore with all 12 min, by member 2 | 201, dishwasher-descale 12 min by member 2 | pass |
| E4 | `DELETE .../chores/kitchen--stove-wipe/completions/kitchen--stove-wipe--2026-12-06` | 204, schedule back to before E1 | 204, `lastDoneAt`/`nextDueAt` equal to the values before E1 | pass |
| E5 | 12 invalid bodies: none, `chores` a string, `[]`, 101 entries, a duplicate ID, `postponed`, ID `../x`, numeric ID, `minutes` -1 / 2.5 / `"30"`, malformed JSON | 400 on `fields.chores` / `fields.minutes` (malformed JSON: the JSON error) | as expected for each | pass |
| E6 | a bedroom chore with a valid kitchen chore; an unknown ID; `x--y` — each posted to kitchen | 400 `fields.chores` naming the foreign IDs | `Not chores of this room: <id>` each time | pass |
| E7 | unknown room, malformed room ID (`a%2Fb`), unknown household, no token, garbage token, outsider (`demo-studio-1`) | 404, 404, 404, 401, 401, 403 | as expected | pass |
| E8 | read the kitchen chore listed with E5–E7 bodies | unchanged | unchanged | pass |
| E9 | one done chore with `minutes: 0`; one skipped chore with `minutes: 40` | 201, 0 min each | 201, 0 and 0 min | pass |
| S1 | bathroom: two done chores (5 and 10 min), no `minutes`; read `stats/2026-12` | 201, own minutes, stats +15 | 5 and 10, stats 12 → 27 | pass |
| S2 | wipe-sink (done in S1) and mop-floor, `minutes: 50` | 201, `skipped: [wipe-sink]`, mop-floor 50, stats +50 | as expected, 27 → 77 | pass |
| S3 | undo S2's completion | 204, stats −50, chore schedule restored | 77 → 27, schedule restored | pass |
| S4 | one skipped chore, `minutes: 0` | 201, no stats change | 201, stats stay 27 | pass |

Emulators and API stopped, `api/.env` deleted; emulator data was in memory only.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Pass: continue with task-gitops.
