---
task: chore-catalog-api
artifact: test-report
round: 1
tested_commit: b0c0f40
verdict: pass            # pass | fail
---

# Test report: chore-catalog-api, round 1

## Environment

- Node v24.15.0, JDK 21.0.13, Windows 11 Pro, Firestore and Auth emulators (`demo-household-cleaning`); no real services

## Automated tests

- Clean install (`npm ci` in api and web), build, test, lint: API 22 passed, 0 failed, 0 skipped; web 13 passed, 0 failed; build ok; lint reports nothing
- No code changed since the reviewed commit `888d4f0` (`git diff` outside `work/` is empty)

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
| existing tests, `locales.spec.js` (now covers `catalog/`) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E3 | pass |
| R2 | T2, E3 | pass |
| R3 | T4, E1, E2 | pass |
| R4 | T5, E3 | pass |
| R5 | T6, E3 | pass |
| R6 | T7, E4, E5 | pass |
| R7 | T8, E8 | pass |
| R8 | T3, `locales.spec.js` | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `npm run seed:catalog` on an empty emulator, `api/.env` from the example | logs the project and `9 room types, 15 appliances, 10 actions, 54 chores, 3 templates`, exit 0 | as expected | pass |
| E2 | the same command a second time, then count documents through the emulator REST API | same log; 9 / 15 / 10 / 54 / 3 documents | 9 / 15 / 10 / 54 / 3 | pass |
| E3 | `GET /api/catalog/room-types`, `/appliances`, `/actions`, `/chores`, `/templates` on the running API | 200 with 9 / 15 / 10 / 54 / 3 items; chores carry all fields; templates are `{ id, roomTypes }` | as expected | pass |
| E4 | `GET /api/catalog/templates/studio` | 200 with the whole tree | 200, 6177 bytes, rooms with chores and appliances | pass |
| E5 | `GET /templates/` with `nope`, `studio%2Fx`, `Bad%2Fid`, `UPPER` | 404 `{ "error": "Template not found" }` | 404 with that body each time | pass |
| E6 | `GET /api/catalog/foo` | 404 from the not-found handler | 404 `Route GET /api/catalog/foo does not exist` | pass |
| E7 | `POST /api/catalog/chores` | 404 (read-only) | 404 | pass |
| E8 | `npm run seed:catalog` with an `.env` without `FIREBASE_PROJECT_ID` | message, exit 1, no hang | `FIREBASE_PROJECT_ID is not set`, exit 1 | pass |

Temporary `api/.env`, the emulator data and `firestore-debug.log` were removed; servers and emulators stopped.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| Template summaries come back in document-ID order (apartment, house, studio), not by size; `onboarding-ui` can sort on the client | low |

## Decision

pass: continue with task-gitops.
