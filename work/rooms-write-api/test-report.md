---
task: rooms-write-api
artifact: test-report
round: 1
tested_commit: f975492
verdict: pass            # pass | fail
---

# Test report: rooms-write-api, round 1

## Environment

- Node.js v24.15.0, OpenJDK 21.0.13.1, Firebase CLI 15.38.1, Windows 11 Pro (10.0.26300)
- Firestore and Auth emulators (project `demo-household-cleaning`, in memory, no import or export), catalog and demo households seeded with `seed:catalog` and `seed`; API started with `node src/server.js` on port 3999, the emulator variables set inline (no `api/.env`)

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), web build: passes
- API test command: 68 passed, 0 failed, 0 skipped; web unit tests: 71 passed, 0 failed (17 files); lint: no problems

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
| existing (`catalog-build`, `households-write`, `households`) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, T2, checks E1, E3 | pass |
| R2 | T1, T2, check E2 | pass |
| R3 | T6, checks E5, E6 | pass |
| R4 | T7, check E8 | pass |
| R5 | T8, check E7 | pass |
| R6 | T3, checks E4, E5d | pass |
| R7 | T4, checks E10, E11 | pass |
| R8 | T1, T5, check E9 | pass |

## Exploratory checks

All on the seeded `demo-apartment` (owner `demo-apartment-1`, member `demo-apartment-2`) and `demo-studio` (`demo-studio-1`, an outsider to `demo-apartment`).

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | member POST `{ type: "office", locale: "en" }`; GET the `Location` | 201, `Location`, auto-ID, `name: "Office"`, `appliances: []`, `choreCount` 3; GET returns the same room | as expected; GET 200, identical body | pass |
| E2 | GET `chores?roomId=<new>` | 3 office chores, IDs `<roomId>--<key>`, `room: { id, name: "Office" }`, English titles, `lastDoneAt: null`; the two 7-day chores on different days | as expected; 7-day chores due 2026-12-05 and 2026-12-08 (Bucharest), 14-day on 2026-12-05 | pass |
| E3 | owner POST kitchen, name `"  Bucătăria de vară  "`, extra `appliances`, `choreCount: 99`, `id`; GET rooms | 201, trimmed name, extra fields ignored; listed with `choreCount` 4 | as expected | pass |
| E4 | POST invalid bodies: `{ type: "garage", name: "" }`, `{}`, name of 61 chars, only spaces, number, `type` array, `__proto__`, `toString`, locale `fr`, array body, `text/plain` body, malformed JSON | 400 naming each invalid field; nothing written | as expected (malformed JSON: 400 `Request body is not valid JSON`); room count unchanged each time | pass |
| E4b | POST name of exactly 60 characters | 201 | 201, name length 60 | pass |
| E5 | member PATCH `{ name: "  Bucătăria mare ", type: "bathroom", choreCount: 0 }`; GET room and its chores | 200, trimmed name, type and count unchanged; all 4 chores show the new name | as expected | pass |
| E5d | PATCH `{}`, `name: ""`, 61 chars, `null` | 400 `fields.name` | as expected | pass |
| E6 | PATCH a seeded bathroom with 8 chores and 67 completions to `Redenumit` | chores show `Redenumit`; completions keep `Baie` | as expected | pass |
| E7 | DELETE that room without `cascade`, with `cascade=TRUE`, `=1`, `=false`, repeated `cascade=true` | 409 with the chores message, nothing deleted | as expected | pass |
| E7b | DELETE `?cascade=true`, then GET the room and its chores; DELETE again | 204 with no body; room 404, 8 chores gone, 67 completions kept; second DELETE 404 | as expected | pass |
| E8 | DELETE a room seeded with no chores and a stale `choreCount: 5` | 204, then GET 404 | as expected | pass |
| E9 | No token, invalid token, outsider (POST, PATCH, DELETE with cascade, also with an invalid body), unknown household, unknown room, `a.b`, `a%2Fb`, 129-char ID, a room of another household | 401, 401, 403, 404 household, 404 room; nothing written | as expected; room count and names unchanged | pass |
| E9b | PATCH unknown room with `{}` | 400 (validation before reads, API-5) | 400 | pass |
| E10 | fill `demo-studio` to 27 rooms, then 6 parallel POSTs | at most 30 rooms; the rest 409 `A household has at most 30 rooms` | 3 × 201, 3 × 409, exactly 30 rooms | pass |
| E10b | POST at 30 rooms | 409, no room and no chore written | as expected | pass |
| E11 | owner PATCH `demo-studio` time zone with 30 rooms (107 chores) | 200 (the cap keeps it below the write limit) | 200, `America/New_York` | pass |
| M1–M12 | README manual checks for households and the token command (GET, rooms, `due=today`, `due=soon`, 404, 401, 403, POST house, invalid POST, PATCH owner, PATCH member, unknown uid) | as written in `README.md` | as written; new house: 11 rooms, 85 chores | pass |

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
