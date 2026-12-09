---
task: calendar-view
artifact: test-report
round: 1
tested_commit: 87e8c92
verdict: pass            # pass | fail
---

# Test report: calendar-view, round 1

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13, Windows 11 Pro 10.0.26300; Firebase CLI 15.38.1 with the Firestore and Auth emulators (project `demo-household-cleaning`), started in memory without `--import`/`--export` for the exploratory checks; `run seed` demo data; API on port 3000 with the `api/.env.example` values passed as environment variables (no `api/.env` created). Today was 2026-12-09 in `Europe/Bucharest`.

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`) and test command: API 188 passed, 0 failed, 0 skipped; web 241 passed, 0 failed, 0 skipped

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`calendar-api.test.js`, R1, R3) | pass |
| T2 | yes (`calendar-api.test.js`, R2) | pass |
| T2b | yes (`calendar-api.test.js`, R2, SEC-9) | pass |
| T3 | yes (`calendar.test.js`, R4) | pass |
| T4 | yes (`calendar.test.js`, R5) | pass |
| T5 | yes (`calendar.test.js`, R6) | pass |
| T6 | yes (`calendar.test.js`, R7) | pass |
| T7 | yes (`calendar-api.test.js`, R8) | pass |
| T8 | yes (`calendar-api.test.js`, R9) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, E13 | pass |
| R2 | T2, T2b, E10, E11 | pass |
| R3 | T1, T3, E2, E3 | pass |
| R4 | T3, E3 | pass |
| R5 | T4, E4 | pass |
| R6 | T5, E5, E14 | pass |
| R7 | T6, E2, E3, E6, E8 | pass |
| R8 | T7, E7, E8 | pass |
| R9 | T8, E12 | pass |

## Exploratory checks

Requests to `/api/households/demo-apartment/calendar` as `demo-apartment-1` (token from `run token`) unless stated; expected days were computed independently from `GET .../chores` and `GET .../completions`.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `?from=2026-12-01&to=2026-12-31` (the plan's manual check) | 200 with `from`, `to`, `timezone`, `today`, `due`, `done` | 200, `Europe/Bucharest`, today `2026-12-09`, 135 due, 36 done, 227 ms | pass |
| E2 | Same answer: due entries | only R3 fields (+`overdue`), days in [today, to], `overdue` only on today, sorted by day then id | 0 extra keys, 0 outside, 0 misplaced `overdue`, sorted | pass |
| E3 | Each of the 40 elastic chores vs. its `nextDueAt` and `everyDays` | days start (or today if overdue), start+n, … up to `to`; title, room, minutes, importance copied | all 40 match | pass |
| E4 | Each of the 16 fixed chores (weekly BYDAY, monthly BYMONTHDAY) | first entry on its due day, the rest on rule days; every weekly rule day present | all 16 match | pass |
| E5 | Chores with `nextDueAt: null` | not listed | none listed | pass |
| E6 | The 9 chores `GET .../chores` marks `overdue` | an entry on today with `overdue: true` | 9 of 9 | pass |
| E7 | Same answer: `done` | records with `day` = local day of `doneAt`, in [from, today], ascending; same set as the history route over those days | 36 = 36, keys `id, day, chore, room, by, status, doneAt, minutes`, sorted | pass |
| E8 | Past-only range `2026-11-01..30`; future-only `today+10..today+20` | past: no due, completions; future: due, no done, no `overdue` | past 0 due / 160 done; future 60 due / 0 done | pass |
| E9 | `from=to=today`; exactly 42 days; window edges `today+689..+730` and `today−365..−324` | 200 each; today-only entries on today | all 200 (≤ 48 ms); 12 entries on today | pass |
| E10 | `from=2026-02-30`; reversed; 43 days; missing `from`; missing `to`; repeated `to`; `1-12-2026`; `2026-12-1`; `from` 366 days back; `to` 731 days ahead; `9999-12-01..31`; `0000-01-01`; `from[x]=1` | 400 `Invalid query` with `fields` naming the bad parameter, answered at once | each 400 with the right field (`from`/`to`) and message | pass |
| E11 | Unknown parameter `foo=bar` | ignored, 200 | 200 | pass |
| E12 | `demo-studio-1` (non-member); no token; forged token; unknown household; non-member and no token with a bad query | 403, 401, 401, 404; auth before the query check | 403 `Not a member of this household`, 401, 401, 404; 403 and 401 with the bad query | pass |
| E13 | `/demo-studio/calendar` as `demo-studio-1`, 7 days from today | 200 for its own member | 200, 32 due | pass |
| E14 | POST a one-off chore due 2026-12-15 (balcony), read the month, then `from=2026-12-16`, then DELETE it | one entry on 12-15 with the R3 fields; none after; deleted | one entry on 12-15 (`assignee: null`); 0 after; DELETE 204 | pass |

The temporary chore was deleted; the API and the emulators were stopped, and the in-memory emulator data went with them (`emulator-data/` untouched).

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
