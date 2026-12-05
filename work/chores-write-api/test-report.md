---
task: chores-write-api
artifact: test-report
round: 1
tested_commit: cbd77a0
verdict: pass            # pass | fail
---

# Test report: chores-write-api, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro; Firebase emulators (Firestore, Auth; firebase-tools from `api/package-lock.json`) on OpenJDK 21.0.13 (Temurin), project `demo-household-cleaning`, in memory (started without `--import`/`--export-on-exit`); the API started with `node src/server.js` and the emulator variables, catalog and demo households seeded

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), build (`npm --prefix web run build`: built) and test command: API 86 passed, 0 failed, 0 skipped; web 71 passed, 0 failed, 0 skipped (17 files)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes: "POST /chores by a member creates the chore with every default, due today" | pass |
| T2 | yes: "a chore of an appliance copies the stored room and appliance names and starts on dueOn" | pass |
| T3 | yes: "a one-off chore is stored with its recurrence and is due today" | pass |
| T4 | yes: "invalid chore data or references answer 400 naming the fields and write nothing" | pass |
| T5 | yes: "DELETE /chores/:choreId deletes the chore, keeps its completions and recounts the room" | pass |
| T6 | yes: "a household at 400 chores refuses a new chore, room or appliance with 409" | pass |
| T7 | yes: "chore writes answer 401 without a token and 403 to a non-member, and change nothing" | pass |
| T8 | yes: "a fixed recurrence answers the not-supported placeholder; an elastic one needs everyDays 1 to 365" | pass |
| T9 | yes: "dueOn in the past or not a real day, and an assignee who is not a member, are refused" | pass |
| T10 | yes: "a one-off chore has no next due day" | pass |
| existing (rooms, appliances, households, catalog, recurrence) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, E2 | pass |
| R2 | T1, E1 | pass |
| R3 | T2, E2 | pass |
| R4 | T3, T10, E3; `fixed` as the TD-chores-write-api-1 placeholder (plan v4): T8, E4 | pass (elastic, once); `fixed` moved to `chores-fixed-rules` |
| R5 | moved to `chores-fixed-rules` (plan v4, C1); tested as the 400 placeholder: T8, E4 | pass as placeholder; allow-list not delivered here |
| R6 | T1, T2, T3, T9, E1, E2, E8 | pass (fixed branch moved) |
| R7 | T4, T9, E5, E6, E7, E9, E10 | pass |
| R8 | T5, E14 | pass |
| R9 | T1, T5, E1, E2, E14 | pass |
| R10 | T6 | pass |
| R11 | T7, E12, E13 | pass |

## Exploratory checks

All on `demo-apartment` as `demo-apartment-1` (owner) unless named; "today" 2026-12-05, Europe/Bucharest.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | POST `{ title: "  Udat plantele  ", roomId: "balcony", recurrence: elastic 7, extra: "ignored" }` | 201, `Location`, trimmed title, defaults, `lastDoneAt: null`, `due: "today"`, unknown field dropped; balcony `choreCount` 2 → 3 | as expected; `nextDueAt` 2026-12-04T22:00Z (local midnight); `choreCount` 3, then 5 after E8 | pass |
| E2 | POST kitchen chore, `applianceType: "fridge"`, `action: "defrost"`, assignee `demo-apartment-2`, `dueOn: "2026-12-08"`, all optional fields set | 201 with `room` `Bucătărie`, `appliance` `Frigider`, given values, `nextDueAt` local midnight 8 Dec, `due: "upcoming"` | as expected (`2026-12-07T22:00:00.000Z`); first try with `action: "clean"` (not a catalog key) correctly answered 400 `fields.action` | pass |
| E3 | POST `{ recurrence: { type: "once" } }` in the hallway | 201, recurrence `{ type: "once" }`, due today | as expected; hallway `choreCount` 3 → 4 | pass |
| E4 | POST `fixed` `FREQ=WEEKLY;BYDAY=MO` and `FREQ=HOURLY` | 400 `fields.recurrence` placeholder | both "Fixed repeat rules are not supported yet" | pass |
| E5 | POST `{ title: "", minutes: 0 }`; then a body with every optional field invalid (everyDays 366, minutes 241, effort 0, importance 4, notify `email`, action `fly`, applianceType `rocket`, assignee from another household, `dueOn` yesterday) | 400 naming every invalid field at once | first: `title`, `roomId`, `recurrence`, `minutes`; second: all nine fields | pass |
| E6 | POST with `roomId: "nope"` and `roomId: "a/b"` | 400 `fields.roomId`, nothing written | "Room not found in this household" / pattern message; room counts unchanged | pass |
| E7 | POST `applianceType: "fridge"` on the balcony (no fridge) | 400 `fields.applianceType` | "The room has no such appliance" | pass |
| E8 | POST `dueOn` today, `2028-12-04` (today + 730), `2028-12-05`, `2027-02-29`, `2026-13-01` | first two 201, the rest 400 `fields.dueOn` (no 500) | as expected | pass |
| E9 | POST title of 81 characters, `minutes: 1.5`, `minutes: "15"` | 400 on the field | as expected | pass |
| E10 | POST `assignee: "__proto__"` | 400 `fields.assignee` | as expected | pass |
| E11 | POST malformed JSON; POST `[]` | 400, no 500 | "Request body is not valid JSON"; `[]` → 400 naming the required fields | pass |
| E12 | POST without a token; as `demo-studio-1` (non-member); to household `nope` | 401, 403, 404 | as expected; no counts changed | pass |
| E13 | DELETE `kitchen--stove-wipe` without a token and as `demo-studio-1` | 401, 403 | as expected | pass |
| E14 | DELETE `kitchen--stove-wipe` (18 completions); again; DELETE `bad.id` | 204, then 404, 404; gone from the list; completions kept; kitchen `choreCount` 18 → 17 = listed chores | as expected; 18 completions of that chore and 306 in total still stored | pass |

R10 was not repeated by hand (it needs 400 seeded chores); T6 covers it. The emulators and the API were stopped, the in-memory data went with them, and the temporary token files and script were deleted.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

pass: every test passes and every criterion this task still owns is met. The `fixed` parts of R4 and R6 and all of R5 were moved to `chores-fixed-rules` with the user (plan v4); here they answer the 400 placeholder (TD-chores-write-api-1). Continue with task-gitops.
