---
task: seed-data
artifact: test-report
round: 1
tested_commit: 96f8131
verdict: pass            # pass | fail
---

# Test report: seed-data, round 1

## Environment

- Node 24.15.0, Windows 11 Pro (10.0.26300), OpenJDK 21.0.13.1 (Temurin), firebase-tools 15.x from `api/node_modules`; Firestore and Auth emulators, project `demo-household-cleaning`; `api/.env` copied from `api/.env.example` for the run

## Automated tests

- Clean install (`npm ci` in both parts), web build passes; lint: no problems
- API: 41 passed, 0 failed, 0 skipped; web: 46 passed, 0 failed, 0 skipped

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
| R1 | T7, E3 | pass |
| R2 | T5, E1, E2 | pass |
| R3 | T8, E5 | pass |
| R4 | T4, E4, E6 | pass |
| R5 | T4, E4, E7 | pass |
| R6 | T4, E4 | pass |
| R7 | T1, T2 | pass |
| R8 | T4, E4 | pass |
| R9 | T4, T8, E4, E7 | pass |
| R10 | T3 | pass |
| R11 | T7, E3, E4 | pass |
| R12 | T6, E3 (551 completions in one run) | pass |
| R13 | E8, E9, E10 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `node --env-file=<env without FIRESTORE_EMULATOR_HOST> src/seed/cli.js` | DATA-7 error, exit 1 | `FIRESTORE_EMULATOR_HOST is not set: …(DATA-7)`, exit 1 | pass |
| E2 | same, with the host set and `FIREBASE_PROJECT_ID=household-real` | error, exit 1 | `FIREBASE_PROJECT_ID must start with "demo-", got "household-real"`, exit 1 | pass |
| E3 | `npm run emulators` (no `emulator-data/` yet), write household `qa-other` with 1 room, `npm run seed:catalog`, then `npm --prefix api run seed` twice | starts normally; count lines, exit 0, same counts both times | `demo-apartment: 7 rooms, 56 chores, 312 completions`, `demo-studio: 4 rooms, 32 chores, 239 completions`, exit 0 twice | pass |
| E4 | inspection script over the stored documents after the second run | members map, Romanian names, `choreCount`, room copies, both recurrence types with parsable RRULEs, four statuses, `doneAt` in the last 60 days, `lastDoneAt` = latest done/partial, a `null` assignee | all true in both households (16 and 8 fixed rules, weekly `BYDAY` and monthly `BYMONTHDAY`); `qa-other` and its room unchanged; households = the two demos + `qa-other` | pass |
| E5 | `GET /api/households/demo-apartment` on `npm run dev` | name, `Europe/Bucharest`, owner, 3 members | `Apartament demo`, `Europe/Bucharest`, `demo-apartment-1`, 3 members (owner + 2 member) | pass |
| E6 | `GET .../demo-apartment/rooms` | 7 rooms, Romanian names, `choreCount` | Baie 8, Balcon 2, Birou 6, Bucătărie 17, Dormitor 10, Hol 3, Sufragerie 10 (= 56) | pass |
| E7 | `GET .../demo-apartment/chores` and `.../demo-studio/chores` | every `due` value, chore fields with ISO dates | apartment: 56 chores, overdue 11, today 3, upcoming 42 (40 elastic, 16 fixed); studio: 32, overdue 5, today 2, upcoming 25; fields as R5 | pass |
| E8 | emulators in their own console; Ctrl+C (CTRL_C_EVENT) | export to `emulator-data/` before shutdown | `Exporting data to C:\master\TIC\proiect\emulator-data` … `Export complete`, then shutdown; npm's "Terminate batch job?" prompt appears only after the export | pass |
| E9 | `git status --short --ignored emulator-data` | ignored | `!! emulator-data/` | pass |
| E10 | `npm run emulators` again, inspection script, `GET /api/households/demo-studio` | demos, `qa-other` and the catalog imported | import lines for Firestore and Auth; both demos with the same counts, `qa-other`, 3 `catalogTemplates`; `Garsonieră demo` | pass |
| E11 | `npm run seed` with `.env` but the emulators stopped | an error and exit 1 | no output, still running after 90 s (killed) | see known issues |

Temporary data deleted: `api/.env`, `emulator-data/`, household `qa-other` (with the emulator data); servers stopped.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| `npm run seed` hangs with no output when `FIRESTORE_EMULATOR_HOST` is set but the emulator is not running (the Admin SDK keeps retrying); stop it with Ctrl+C and start the emulators first | low |
| Faker `fakerRO.person.fullName()` sometimes adds a title that does not fit the first name, for example `Dra Darius Lazar`, `Dna Janeta Iacob` in `demo-apartment` | low (cosmetic) |

## Decision

Pass: continue with task-gitops.
