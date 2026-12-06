---
task: chores-edit-api
artifact: test-report
round: 1
tested_commit: 51f6961
verdict: pass            # pass | fail
---

# Test report: chores-edit-api, round 1

## Environment

- Node.js v24.15.0, OpenJDK 21.0.13 (Temurin), Windows 11 Pro 10.0.26300
- Firestore and Auth emulators (firebase-tools 15, project `demo-household-cleaning`); exploratory checks on a fresh in-memory emulator (no `--import`/`--export`), with `seed:catalog` and `seed`, and the API (`node src/server.js`, env vars instead of `api/.env`) on port 3000. Today = 2026-12-06 (Sunday), household time zone Europe/Bucharest

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`) and test command: API 103 passed, 0 failed, 0 skipped; web 71 passed, 0 failed, 0 skipped
- Lint (API and web): no problems; build not run (web untouched)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (2 tests in `chores-validation.test.js`) | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |
| T9 | yes (`appliances-write.test.js`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T2, E1, E4a′, E5b′, E6b′ | pass |
| R2 | T1, T2, E2, E3c | pass |
| R3 | T1, T3, E3a–E3g | pass |
| R4 | T4, E4a–E4f | pass |
| R5 | T5, E5a–E5g | pass |
| R6 | T6, E6a–E6f, E10 | pass |
| R7 | T6, E6b, E6f, E10 | pass |
| R8 | T9, E7 | pass |
| R9 | T7, E8 | pass |
| R10 | T8, E9 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | PATCH `hallway--hallway-mop-floor` `{ minutes: 30 }` | 200; only `minutes` changes; body = listed chore | 200, minutes 30, every other field unchanged; body deep-equals the list (patched keys come in a different order, values equal) | pass |
| E2 | PATCH `{ nextDueAt, lastDoneAt: "2020-01-01", foo: 1, title: "Mop" }` | only the title changes | 200, title "Mop", dates unchanged, no `foo` | pass |
| E3a | PATCH `{ title: "", effort: 9 }` | 400 naming exactly `title`, `effort` | 400 with both fields | pass |
| E3b–c | PATCH `{}`; `{ foo, nextDueAt }` | 400 `fields.body` | 400 "Give at least one field to change" | pass |
| E3d | six wrong-typed fields (`minutes: "30"`, `title: null`…) | 400 naming all six | 400, six fields | pass |
| E3e–f | malformed JSON; array body | 400 | 400 "Request body is not valid JSON"; 400 `fields.body` | pass |
| E3g | list after E3a–f | unchanged | unchanged | pass |
| E4a | weekly-MO chore (no stored `since`), `dueOn` Wed 2026-12-09 | `since` 2026-12-14, `nextDueAt` its local midnight | `since` 2026-12-14, `2026-12-13T22:00:00.000Z` | pass |
| E4a′ | weekly-TH chore, `dueOn` Sat 2026-12-12; compare with list (`deepStrictEqual`) | `since` 2026-12-17; equal | as expected; equal | pass |
| E4b–c | elastic chore `dueOn` 2026-12-20; `dueOn` today | that local midnight; `due` today | `2026-12-19T22:00Z`; `due` today | pass |
| E4d | `dueOn` yesterday, 2029-01-01, 2026-02-30 | 400 `fields.dueOn`, nothing written | 400 ×3, chore unchanged | pass |
| E4e | monthly day-8 rule, `dueOn` 2027-06-09 (summer time) | `since` 2027-07-08, midnight UTC+3 | `since` 2027-07-08, `2027-07-07T21:00Z` | pass |
| E4f | new rule `BYDAY=FR` with `dueOn` Mon 2026-12-07 | `since` 2026-12-11 | `since` 2026-12-11, `2026-12-10T22:00Z` | pass |
| E5a | elastic 14 → 7, done 2026-11-18 | overdue, due 2026-11-25 | overdue, `2026-11-24T22:00Z` | pass |
| E5b, E5b′ | fixed TH → TU; TU → WE; compare with list | first rule day from today (12-08; 12-09); equal | as expected; equal | pass |
| E5c | same rule resent | no change | 200, body identical | pass |
| E5d | fixed → elastic 10, done 2026-12-03 | `rule`/`since` dropped, due 2026-12-13 | `{ type: elastic, everyDays: 10 }`, `2026-12-12T22:00Z` | pass |
| E5e–f | never-done elastic 60 → 30; → once | `nextDueAt` kept | kept | pass |
| E5g | rule with `BYHOUR` | 400 `fields.recurrence` | 400 | pass |
| E6a | unknown `roomId`; fridge into bathroom; `applianceType` absent in current room; malformed `roomId` | 400 on the field; rooms and chore unchanged | 400 `roomId` / `applianceType` / `applianceType` / `roomId`; unchanged | pass |
| E6b, E6b′ | move a fridge chore kitchen → bathroom; a stove chore → office | same ID, new `room` copy, `appliance` null, counts n − 1 / m + 1 = lists | kitchen 17 → 16, bathroom 8 → 9, equal to lists; body deep-equals list | pass |
| E6c–e | `applianceType` only (washing-machine); `roomId` = current room; `applianceType: null` | appliance set; no change and counts unchanged; appliance null | as expected | pass |
| E6f | move to bedroom with `applianceType: curtains` | room and appliance copies; counts ±1 | bedroom 10 → 11, living room 10 → 9 | pass |
| E7 | after E6b, DELETE kitchen fridge `?cascade=true`, POST fridge again | moved chore unchanged; kitchen gets an auto-ID fridge chore; count = list | 204/201; moved chore identical; `l8ky4PjMiZaCLPdvUqWH` added; 17 = 17 | pass |
| E8 | `assignee` non-member / member / null; unknown and malformed `choreId` | 400 `fields.assignee`; 200; 200; 404 ×2 | as expected | pass |
| E9 | no token, bad token, non-member, unknown household, plain member | 401, 401, 403, 404, 200; nothing changed by refusals | as expected | pass |
| E10 | orphan chore (balcony room doc deleted in the emulator): edit; `applianceType`; move to hallway | 200; 400 `applianceType` (not 500); 200, only hallway recounted | 200; 400; 200, hallway 3 → 4 | pass |
| E11 | PATCH with every current value | 200, no change | 200, body identical | pass |
| M1 | README manual checks, Appliances (5 calls) after a fresh `seed` | as documented | as documented (counts 2 → 4 → 2) | pass |
| M2 | README manual checks, Chores (7 calls) | as documented | as documented (balcony +1; kitchen 18 → 17) | pass |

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
