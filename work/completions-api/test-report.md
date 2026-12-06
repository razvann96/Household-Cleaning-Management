---
task: completions-api
artifact: test-report
round: 1
tested_commit: 3d03c20
verdict: pass            # pass | fail
---

# Test report: completions-api, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro; Firebase CLI 15.38.1 with the Firestore and Auth emulators (Temurin JDK 21.0.13), project `demo-household-cleaning`; household time zone `Europe/Bucharest`; exploratory checks on 2026-12-06 against fresh emulators (no import or export) seeded with `seed`, the API on port 3100

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), web build: succeeded
- API `node:test` in the emulators: 119 passed, 0 failed, 0 skipped
- Web Vitest: 71 passed, 0 failed, 0 skipped (17 files; `web/` unchanged)
- Lint (`api` and `web`): no problems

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
| T10 | yes | pass |
| T11 | yes | pass |
| T12 | yes | pass |
| T13 | yes | pass |
| T14 | yes | pass |
| T15 | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, E2 | pass |
| R2 | T2, E4 | pass |
| R3 | T3, E5 | pass |
| R4 | T4, T5, E6, E7 | pass |
| R5 | T6, T7, E8, E12 | pass |
| R6 | T8 | pass |
| R7 | T9, E3 | pass |
| R8 | T10, E5, E9 | pass |
| R9 | T1, E10 | pass |
| R10 | T1, E1, E2 | pass |
| R11 | T13, T14, T15, E15 | pass |
| R12 | T11, E16 | pass |
| R13 | T12, E11, E13, E14 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | member 1 POSTs `done` on elastic 30-day chore `balcony--balcony-mop-floor`, with an unknown field `extra` | 201, `Location` ending `/completions/<choreId>--2026-12-06`, `by` the caller, no `previous`, `lastDoneAt` = `doneAt`, `due` | 201, that `Location`, `by` demo-apartment-1, no `previous` or `extra`, `lastDoneAt` = `doneAt`, `nextDueAt` 2027-01-04T22:00Z (local midnight 01-05), `due` upcoming | pass |
| E2 | read the stored completion in the emulator; `GET /chores` | stored `previous: { lastDoneAt, nextDueAt }`; list shows the new schedule | `previous` with both keys; list shows the same `lastDoneAt`, `nextDueAt`, `due` | pass |
| E3 | member 2 POSTs `partial` for the same chore and day | 409, first completion unchanged | 409 "The chore already has a completion on that day"; stored status still `done` | pass |
| E4 | member 2 POSTs `partial` on a 15-minute chore | 201, minutes 8, `lastDoneAt` = `doneAt`, `by` member 2 | as expected | pass |
| E5 | `skipped` with `minutes: 30` | 201, minutes 0, `lastDoneAt` kept, `nextDueAt` moved | minutes 0, `lastDoneAt` 2026-12-01T12:37Z kept, `nextDueAt` 12-09 local | pass |
| E6 | `postponed`, `until` 2026-12-11 | 201, minutes 0, `nextDueAt` local midnight of 12-11 | 2026-12-10T22:00Z, `due` upcoming | pass |
| E7 | `postponed` with `until` +31 days, `2026-02-30`, then +30 days | 400 `fields.until`, 400 `fields.until`, 201 | as expected | pass |
| E8 | `done` with `on` 7 days back (2026-11-29), `minutes: 0`; stored `lastDoneAt` 11-15 | 201, `doneAt` local noon, minutes 0, schedule moves (later than `lastDoneAt`) | `doneAt` 2026-11-29T10:00Z, minutes 0, `lastDoneAt` moved to it | pass |
| E9 | `done` with `minutes` 1.5, -1, then 600 | 400, 400 `fields.minutes`, then 201 with 600 | as expected | pass |
| E10 | read `stats/2026-12` before and after | member 1 +615 (15 + 600), member 2 +8; minutes-0 and 0-minute statuses add nothing | +615, +8 | pass |
| E11 | body `{}`, malformed JSON, `[]`, `status: "DONE"` | 400 each, nothing written | 400 `fields.status`, 400 "Request body is not valid JSON", 400 `fields.status`, 400 `fields.status`; no completion | pass |
| E12 | `status: "nope"`, `on: "5.12.2026"` | 400 with `fields.status` and `fields.on` | both fields | pass |
| E13 | no token, a garbage token, a member of `demo-studio` | 401, 401, 403, nothing written | 401, 401, 403; no completion | pass |
| E14 | unknown chore, malformed chore ID, unknown household | 404, 404, 403 or 404 | 404, 404, 404 | pass |
| E15 | `done` on fixed chore `FREQ=MONTHLY;BYMONTHDAY=10` on 2026-12-06 | `nextDueAt` 2026-12-10 local midnight | 2026-12-09T22:00Z (Thu 10 Dec) | pass |
| E16 | create a one-off chore through the API, then `done` | 201, `nextDueAt` null, `due` null | 201, `nextDueAt` null, `due` null, minutes 20 | pass |

The README's manual checks cover only the web app, which this task does not change; not run.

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
