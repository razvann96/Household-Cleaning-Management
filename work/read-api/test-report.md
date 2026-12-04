---
task: read-api
artifact: test-report
round: 1
tested_commit: 56b689f
verdict: pass
---

# Test report: read-api, round 1

## Environment

- Node v24.15.0, Windows 11, Java 21 (Temurin) for the Firebase Firestore and Auth emulators (project `demo-household-cleaning`); no external services. Code is unchanged since the reviewed commit `ffa2246` (only `work/` files differ).

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`) and `npm --prefix api test`: 31 passed, 0 failed, 0 skipped. The web suite is not rerun (no web change).

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`dates.test.js`, 2 tests) | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T2, E1 | pass |
| R2 | T3, E2 | pass |
| R3 | T3, E3 | pass |
| R4 | T4, E8 | pass |
| R5 | T5, E9 | pass |
| R6 | T1, T6, E10-E12 | pass |
| R7 | T7, E4, E5, E13-E18 | pass |
| R8 | T8, `tech-debt.md` lists TD-read-api-1, `TODO(TD-read-api-1)` in `routes/households.js` | pass |

## Exploratory checks

Real `node src/server.js` on port 3111 against the emulator; household in `Pacific/Auckland` with 2 rooms and 4 chores (3 days ago, now, in 3 days, never due), seeded with `memberIds`.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `GET /api/households/h1` | 200, fields without `memberIds` | 200, `id, name, timezone, ownerId, members` | pass |
| E2 | `GET .../rooms` | 200, name order, defaults for missing fields | Baie (`appliances: []`, `choreCount: 0`) before Bucatarie | pass |
| E3 | `GET .../rooms/b` | 200 that room | 200 | pass |
| E4 | `GET .../rooms/zz` | 404 `{ error }` | 404 `Room not found` | pass |
| E5 | `GET .../rooms/a%2Fb` | 404, no foreign read | 404 `Room not found` | pass |
| E8 | `GET .../chores` | due order, never-due last, ISO dates | over, today, up, never; ISO strings and `null` | pass |
| E9 | `?roomId=a` | only room a | today, never | pass |
| E10 | `?due=overdue` | only the overdue chore | over | pass |
| E11 | `?due=today` | only today's chore | today | pass |
| E12 | `?due=upcoming` | only the upcoming chore | up | pass |
| E13 | `?due=soon` | 400 with `fields.due` | 400 | pass |
| E14 | `?due=` (empty) | 400 | 400 | pass |
| E15 | `?due=today&due=upcoming` | 400 | 400 | pass |
| E16 | `/api/households/nope` and `/nope/rooms` | 404 `{ error }` | 404 `Household not found` | pass |
| E17 | `/api/households/a%2Fb` | 404 | 404 | pass |
| E18 | `?roomId=a&due=today` and `/h1/nothing` | combined filter; unknown route 404 | today only; 404 route error | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| Routes are open: any caller reads any household until `auth-api` (TD-read-api-1, already in `tech-debt.md`) | medium |
| `choreCount` is read as stored and stays 0 until the write APIs exist (planned placeholder) | low |

## Decision

pass: continue with task-gitops.
