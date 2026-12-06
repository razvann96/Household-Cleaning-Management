---
task: chores-fixed-rules
artifact: test-report
round: 1
tested_commit: c0f6586
verdict: pass            # pass | fail
---

# Test report: chores-fixed-rules, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro (10.0.26300), Temurin JDK 21.0.13; Firebase Firestore and Auth emulators (project `demo-household-cleaning`, in memory, no import or export); API started with the `api/.env.example` values as process variables (no `api/.env`); today 2026-12-06 (a Sunday), household `demo-apartment` in Europe/Bucharest

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), web build: built; test command: API 93 passed, 0 failed, 0 skipped; web 71 passed, 0 failed, 0 skipped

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

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T4, T8, checks E1–E3, E10 | pass |
| R2 | T2, T4, check E7 | pass |
| R3 | T1, T2, checks E1, E5, E7 | pass |
| R4 | T3, T4, T8, checks E2, E3 | pass |
| R5 | T7, check E12 | pass |
| R6 | T5, T6, checks E6a–E6d | pass |
| R7 | T4, T8, check E4 | pass |

## Exploratory checks

All POSTs go to `/api/households/demo-apartment/chores` as member `demo-apartment-1`, with `roomId` `balcony`, unless stated.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `FREQ=MONTHLY;BYDAY=-1FR`, no `dueOn` | 201, `since` = last Friday on or after today, `nextDueAt` its local midnight | 201, `since` `2026-12-25`, `nextDueAt` `2026-12-24T22:00:00.000Z`, `due` `upcoming` | pass |
| E2 | `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO`, `dueOn` 2026-12-09 | 201, `since` `2026-12-14` | 201, `since` `2026-12-14`, `nextDueAt` `2026-12-13T22:00:00.000Z` | pass |
| E3 | `FREQ=WEEKLY`, no `dueOn` | 201, `since` today, `due` `today` | 201, `since` `2026-12-06`, `due` `today` | pass |
| E4 | `{ type: "fixed", rule: "FREQ=DAILY", since: "2020-01-01", x: 1 }` | stored `{ type, rule, since }` with the server's `since` | `{ type: "fixed", rule: "FREQ=DAILY", since: "2026-12-06" }` | pass |
| E5 | `FREQ=MONTHLY;BYMONTHDAY=-1`; `FREQ=MONTHLY;BYDAY=SA;BYSETPOS=1` | 201, last day of the month; first Saturday | `since` `2026-12-31`; `2027-01-02` (5 Dec already past) | pass |
| E6a | `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29` | 201, `since` `2028-02-29` | 201, `since` `2028-02-29` | pass |
| E6b–d | YEARLY Feb 30; Feb 29 with `dueOn` 2028-03-01; `FREQ=DAILY;BYDAY=MO;BYSETPOS=2` | 400 `fields.recurrence` "no day in the next 730 days", at once | 400 with that message, 13–45 ms each | pass |
| E7 | 19 refused rules: `FREQ=HOURLY`, `COUNT=3`, `freq=weekly`, `RRULE:` prefix, repeated `FREQ`, a space, `INTERVAL=0`, `INTERVAL=100`, `BYDAY=1MO` with WEEKLY, `BYMONTH=13`, BYSETPOS alone, `__proto__=1`, `UNTIL`, trailing `;`, `BYMONTHDAY=0`, `BYDAY=6FR`, a 223-character rule, a number, a missing rule | 400 `fields.recurrence` with the rule message | 400 `fields.recurrence` for all 19 | pass |
| E8 | empty `title` and `FREQ=HOURLY` | 400 naming both fields | `fields` has `title` and `recurrence` | pass |
| E9 | valid fixed chore without a token; as `demo-studio-1` (not a member) | 401; 403 | 401 "Authentication required"; 403 "Not a member of this household" | pass |
| E10 | chore count before, after the 7 accepted and after all refused POSTs; `GET .../chores` | 56 → 63 → 63; new chores listed with `since` | 56 → 63 → 63; the 7 chores are listed with their `since`, `nextDueAt` and `due` | pass |
| E11 | `GET .../chores`, seeded fixed chores (no `since`) | still listed with their `nextDueAt` | 16 seeded fixed chores, recurrence without `since`, e.g. `FREQ=MONTHLY;BYMONTHDAY=6` due 2026-12-06 | pass |
| E12 | script: `nextDueAt` (Bucharest) of the E2 recurrence after 12-14, 12-21, 12-27 22:00 local, 12-28; same rule without `since` after 12-16; seed `FREQ=MONTHLY;BYMONTHDAY=6` after 12-06 | 12-28, 12-28, 12-28, 2027-01-11 local midnight; without `since` counted from the day as before; 2027-01-06 | as expected (`2026-12-27T22:00Z` ×3, `2027-01-10T22:00Z`; `2026-12-27T22:00Z`; `2027-01-05T22:00Z`) | pass |
| E13 | README manual check (line 220): POST `FREQ=WEEKLY;BYDAY=MO` | README still expects the placeholder 400 | 201 (the new behaviour); README not yet updated | see known issues |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| `README.md` chore manual check (line 220) and `docs/TECH_DEBT.md` still describe the removed placeholder refusal of fixed rules; task-doc-updates updates them (noted in `dev-log.md`) | minor (documentation) |

## Decision

pass: continue with task-gitops.
