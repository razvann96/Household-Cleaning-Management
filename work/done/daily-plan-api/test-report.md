---
task: daily-plan-api
artifact: test-report
round: 1
tested_commit: ebe7835
verdict: pass            # pass | fail
---

# Test report: daily-plan-api, round 1

## Environment

- Node.js v24.15.0, Windows 11 Pro (10.0.26300), Temurin OpenJDK 21.0.13.1
- Firestore and Auth emulators (project `demo-household-cleaning`): in memory inside `emulators:exec` for the suite; started in memory (no `emulator-data/` import or export) for the exploratory checks, with `run seed` data and a temporary `api/.env` from the example, deleted afterwards

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build succeeded; test: API 143 passed, 0 failed, 0 skipped; web 71 passed, 0 failed, 0 skipped; lint (API and web): no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`plan.test.js`, periodDays) | pass |
| T2 | yes (`plan.test.js`, rankChores) | pass |
| T3 | yes (`plan.test.js`, packChores) | pass |
| T4 | yes (`me.test.js`, valid timeBudget) | pass |
| T5 | yes (`me.test.js`, invalid timeBudget) | pass |
| T6 | yes (`me.test.js`, no profile) | pass |
| T7 | yes (`plan-api.test.js`, local budget packing) | pass |
| T8 | yes (`plan-api.test.js`, default 30) | pass |
| T9 | yes (`plan-api.test.js`, 403 and 401) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T4, E4 | pass |
| R2 | T5, E6 | pass |
| R3 | T4, T5, T6, E6, E8 | pass |
| R4 | T7, T9, E1, E9 | pass |
| R5 | T7, T8, E1, E5, E12 | pass |
| R6 | T7, E5, E10 | pass |
| R7 | T7, E2, E12 | pass |
| R8 | T2, E3 | pass |
| R9 | T1 | pass |
| R10 | T3, T7, E3, E11 | pass |
| R11 | T7, E3 | pass |

## Exploratory checks

All as `demo-apartment-1` on `demo-apartment` (Europe/Bucharest), Sunday 2026-12-06, unless stated.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `GET .../plan/today`, profile without `timeBudget` | 200, all six fields, `day` local, `budget` 30 | 200, `day` 2026-12-06, budget 30, used 0, left 30, 4 chores, 5 later; `GET /api/me` has no `timeBudget` | pass |
| E2 | compare plan entries with `GET .../chores` | exactly the today/overdue chores of the caller or the pool | 9 = 9, same IDs; the 27 chores of other assignees absent | pass |
| E3 | inspect plan entries | `id`, `title`, `room`, `minutes`, `importance`, `due`, `priority`; no `previous`, `applied`, `late`; packed minutes ≤ `left`; `left = max(0, budget − used)` | as expected; `chores` in priority order, every `later` chore larger than the minutes still free | pass |
| E4 | `PATCH /api/me` with 7 days plus `role` and `householdIds: []`, then `GET` | 200 with `timeBudget`, no `role`, membership kept, GET equal | as expected; stored keys come back in `sun`…`sat` order (same values) | pass |
| E5 | `GET .../plan/today` after E4 | budget = Sunday's 45 | budget 45, used 0, left 45 | pass |
| E6 | `PATCH /api/me` with `mon` 700, `sun` missing, extra key, 1.5, −1, `"30"`, array, `null`, a string; `{}`; `{ role }` | 400 `fields.timeBudget` each; `{}` and `{ role }` 400 `fields.body`; profile unchanged | as expected | pass |
| E7 | `PATCH /api/me` with malformed JSON | 400 | 400 `Request body is not valid JSON` | pass |
| E8 | new Auth emulator user without a profile: `PATCH` valid, `GET`, `PATCH` invalid | 404, still 404, 400 | 404 `Profile not found`, 404, 400 | pass |
| E9 | plan without token, bad token, as `demo-studio-1`, household `nope`; `PATCH /api/me` without token | 401, 401, 403, 404, 401 | as expected | pass |
| E10 | `POST` done on the first planned chore (5 min), then plan | used +5, left −5, the chore leaves the plan | used 0 → 5, left 45 → 40, chore now `upcoming` and absent | pass |
| E11 | `timeBudget` all 0, then plan | budget 0, left 0, no chores, every candidate in `later` | 0, 0, 0 chores, 8 later | pass |
| E12 | plan as `demo-apartment-2` | default 30; only their own or pool chores; the caller's minutes not counted | budget 30, used 0, 6 candidates, all theirs or pool | pass |

The README manual checks for this task's routes do not exist yet; task-doc-updates adds them (plan step 7).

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
