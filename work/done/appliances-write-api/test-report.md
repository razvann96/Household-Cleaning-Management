---
task: appliances-write-api
artifact: test-report
round: 1
tested_commit: f67d17c
verdict: pass            # pass | fail
---

# Test report: appliances-write-api, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro (10.0.26300), OpenJDK 21.0.13 (Temurin); Firebase Firestore and Auth emulators (firebase-tools from `api/node_modules`, project `demo-household-cleaning`, in memory, no import or export); Vite dev server with Playwright (Chromium) for the UI check

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), build (built), test: 147 passed (API 76, web 71), 0 failed, 0 skipped; lint: no problems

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

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1 | pass |
| R2 | T1, T2, E2, E8 | pass |
| R3 | T3, E3 | pass |
| R4 | T4, E4, E5 | pass |
| R5 | T5 | pass |
| R6 | T6, E6, E7 | pass |
| R7 | T7, E9 | pass |
| R8 | T8, E10, E11 | pass |
| R9 | T9, E12 | pass |

R5 has no exploratory check: every catalog appliance has chores, so the API alone cannot create an appliance with none; T5 seeds one.

## Exploratory checks

Against the seeded `demo-apartment` (`run seed:catalog`, `run seed`), with tokens from `run token`, through curl on `/api/households/demo-apartment/rooms/:roomId/appliances`.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | POST `{type:"fridge",locale:"en"}` to `balcony` (2 chores, no appliances) | 201, `Location …/appliances/fridge`, room with `{fridge, "Fridge"}`, `choreCount` 4 | as expected | pass |
| E2 | GET `chores?roomId=balcony` | 2 fridge chores `balcony--fridge-*`, English titles, `appliance` copy, `lastDoneAt: null`, due today; room chores unchanged | as expected | pass |
| E3 | POST fridge to `balcony` again | 409, room unchanged | 409 "The room already has this appliance"; room unchanged | pass |
| E4 | PATCH `balcony/appliances/fridge` `{name:"  Mini fridge  "}` | 200, name trimmed in the room and in both fridge chores | as expected | pass |
| E5 | GET kitchen chores after E4 | kitchen fridge chores keep "Frigider" | as expected | pass |
| E6 | DELETE `balcony/appliances/fridge` with no query, `?cascade=`, `=1`, `=TRUE`, repeated `cascade=true`; then `?cascade=true` | 409 ×5, nothing changed; then 204, `appliances: []`, `choreCount` 2, room chores kept | as expected | pass |
| E7 | DELETE `kitchen/appliances/fridge?cascade=true` (seeded chores with history) | 204, `choreCount` 17 → 15 = listed chores; completions kept | 204; `choreCount` 15, 15 chores in Firestore; 306 completions, the 2 of `kitchen--fridge-*` kept | pass |
| E8 | POST `{type:"windows"}` to `hallway`, no `locale` (profile `ro`) | 201, name "Ferestre", Romanian titles, both chores due today | as expected | pass |
| E9 | POST `{robot,""}`, `locale:"fr"`, name of 61 chars, `"   "`, `123`, body `[]`, no body, `type:"__proto__"`; PATCH `{}`; PATCH name of 60 chars | 400 `Invalid appliance` naming each field; nothing written; 60 chars 200 | as expected | pass |
| E10 | no token, bad token; outsider (`demo-studio-1`) POST, PATCH, DELETE `?cascade=true`; unknown household; unknown room (POST, PATCH, DELETE); PATCH/DELETE `balcony/appliances/fridge` (none); `/appliances/robot` with `{}`, `/appliances/toString`, `/appliances/..` (`--path-as-is`) | 401, 401, 403 ×3 with nothing written, 404 household, 404 room ×3, 404 appliance for the rest | as expected | pass |
| E11 | member `demo-apartment-2` (not the owner) POST an oven, then DELETE `?cascade=true` | 201, 204 (any member, D60) | as expected | pass |
| E12 | Browser: `hallway` stored with `[{windows, ""}, {oven, "Cuptor vechi"}]`, signed in as `demo-apartment-1`, open `/rooms/hallway`, switch RO → EN | chips "Ferestre" / "Cuptor vechi", then "Windows" / "Cuptor vechi" | as expected | pass |

Note on E10: plain curl turns `/appliances/%2e%2e` into `PATCH …/rooms/hallway/` on the client and renames the room (a valid room rename); with `--path-as-is` the API answers 404. This is how curl works, not a defect.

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
