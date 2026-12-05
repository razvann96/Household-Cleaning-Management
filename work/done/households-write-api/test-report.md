---
task: households-write-api
artifact: test-report
round: 1
tested_commit: 37bf619
verdict: pass            # pass | fail
---

# Test report: households-write-api, round 1

## Environment

- Node.js v24.15.0, OpenJDK 21.0.13.1 (Temurin), Windows 11 Pro 10.0.26300; Firestore and Auth emulators (firebase-tools, project `demo-household-cleaning`, no import or export); API started with `node src/server.js` on port 3000

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), build (web: passes), test: API 60 passed, 0 failed, 0 skipped; web 71 passed, 0 failed; lint: API and web report nothing
- Precondition: `git diff f322bf9 HEAD -- . ':!work'` prints nothing

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes: "POST /api/households builds a house from the template and links it to the caller" | pass |
| T2 | yes: "the names follow the locale in the body, else the profile's locale" | pass |
| T3 | yes: "the API names files equal the web files in both locales" | pass |
| T4 | yes: "a new house gets staggered first due days…", "the same input builds the same household", "a fixed weekly rule is first due within the next 7 days" | pass |
| T5 | yes: "invalid household data answers 400 naming the field and links nothing" | pass |
| T6 | yes: "creating answers 409 without a profile and for an 11th owned household" | pass |
| T7 | yes: "PATCH renames for the owner only and checks the request" | pass |
| T8 | yes: "a new time zone keeps each chore due on the same calendar day" | pass |
| Step 0 hash | demo data at HEAD (API names copy) | `d7452a81…17ad0`, equal to the dev log's baseline: pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E2, E2b, E2c, E2d, E2e | pass |
| R2 | T2, E2c (`Kitchen`), E3b (`Bucătărie`) | pass |
| R3 | T3, Step 0 hash, seed run before E10 (`node src/seed/cli.js`, the script of `npm run seed`, with the emulator variables: `demo-apartment` and `demo-studio` written) | pass |
| R4 | T4, E2d | pass |
| R5 | T5, E4, E4c | pass |
| R6 | T6, E1, E8, E9 | pass |
| R7 | T7, E5c, E6–E6g | pass |
| R8 | T8, E7–E7c, E10 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | new Auth user without profile: `POST /api/households` house | 409, nothing written | 409 "Create your profile first (PUT /api/me)" | pass |
| E2 | after `PUT /api/me`: POST `{ name: "  Casa  ", timezone: "Europe/Bucharest", templateId: "house", locale: "en", extra }` | 201, `Location`, trimmed name, owner in `members` | 201, `Location: /api/households/<id>`, `name: "Casa"`, owner `{ name: "Ana Pop", role: "owner" }`, no `memberIds`, `extra` ignored | pass |
| E2b | `GET /api/households/<id>` | equal to the POST body | equal | pass |
| E2c | `GET …/rooms` | 11 rooms, English names, `choreCount` | 11 rooms incl. `bedroom-2`, `Kitchen` (17 chores) … | pass |
| E2d | `GET …/chores` | 85 chores, `assignee`/`lastDoneAt` null, daily ones due today | 85, all null, first chore due today (local midnight) | pass |
| E2e | `GET /api/me` | lists the ID | lists it | pass |
| E3 | POST studio, no `locale`, `timezone: "europe/bucharest"` | 201, Romanian names, canonical zone | 201, `Europe/Bucharest`; rooms `Baie, Bucătărie, Hol, Sufragerie` | pass |
| E4 | POST with blank name, 61-character name, numeric name, `Mars/Base`, `+01:00`, `castle`, `locale: "fr"`, `templateId: "__proto__"`, `{}`, `[]` | 400 `{ error, fields }` naming the field(s) | 400 each, only the bad field(s) named | pass |
| E4c | `GET /api/me` after the invalid posts | `householdIds` unchanged | 2 (the two valid creates) | pass |
| E5 | POST without token / with `Bearer abc`; PATCH without token | 401 | 401 "Authentication required" / "Invalid or expired token" / 401 | pass |
| E6 | PATCH by a signed-in non-member | 403 | 403 "Not a member of this household" | pass |
| E6b | PATCH unknown well-formed ID | 404 | 404 | pass |
| E6c | PATCH `{}` | 400 | 400, both fields named | pass |
| E6d | PATCH `{ timezone: "Mars/Base" }` | 400 | 400 naming `timezone` | pass |
| E6e | PATCH `{ name: " Casa noua ", ownerId: <other>, members: {} }` by the owner | 200, only the name changes | 200, `Casa noua`, owner and members unchanged | pass |
| E6g | second user added as `member` directly in the emulator; PATCH by them | 403 | 403 "Only the household owner can do this" (their GET: 200) | pass |
| E7 | PATCH `{ timezone: "America/New_York" }` on the house | 200 | 200 | pass |
| E7c | compare all 85 `nextDueAt` before (Bucharest) and after (New York) | same calendar day, local midnight | all 85 equal day, 00:00 | pass |
| E7d | PATCH the same zone again | 200, no change | 200 | pass |
| E8 | create households 3 … 11 for the same owner | 201 × 8, then 409 | 201 × 8, 409; `householdIds` 10 | pass |
| E9 | 12 parallel POSTs by a user owning none | 10 created, the rest 409, no 500 | 10 × 201, 2 × 409; `householdIds` 10 | pass |
| E10 | seeded `demo-studio` (28 chores with `lastDoneAt`): owner PATCHes `Asia/Tokyo` | `nextDueAt` and `lastDoneAt` on the same calendar day at local midnight | 32/32 and 28/28 match; `lastDoneAt` 14:52 Bucharest → 00:00 Tokyo (see known issues) | pass |
| E11 | POST `{bad` with JSON content type | 400 in the error format | 400 "Request body is not valid JSON" | pass |
| E12 | README manual checks: health, missing route, invalid JSON, ready, household reads, 401, 403 for another household, `/api/me`, security rules | as in README | as in README; catalog template routes 404 because this emulator had no catalog seeded (README seeds it first) | pass |

Temporary data: emulators started without import or export, stopped after the checks; scripts deleted.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| A time zone change sets `lastDoneAt` to local midnight, so the time of day of the last completion is lost (as R8 specifies). Not visible in the MVP views; matters if a later feature shows "done at" times from the chore instead of the completion | low |

## Decision

pass: continue with task-gitops.
