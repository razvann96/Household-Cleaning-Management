---
task: firestore-connection
artifact: test-report
round: 1
tested_commit: f2580d8
verdict: pass            # pass | fail
---

# Test report: firestore-connection, round 1

## Environment

- Node 24.15.0, npm 11.12.1, Windows 11 Pro 10.0.26300; Temurin OpenJDK 21.0.13 (added to `PATH` by hand: this shell started before the install, as the dev log notes); Firebase Firestore and Auth emulators from `firebase-tools` ^15.38.1, project `demo-household-cleaning`; no real Firebase project

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`): exit 0; build: passes
- `npm --prefix api test`: both emulators started, 13 passed, 0 failed, 0 skipped; exit 0, emulators stopped (no listener left on 8080/9099)
- `npm --prefix web run test:unit -- --run`: 12 passed, 0 failed, 0 skipped
- lint (API and web): no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`api/test/firestore.test.js`) | pass |
| T2 | yes (`api/test/config.test.js`) | pass |
| T3 | yes (`api/test/health-ready.test.js`) | pass |
| T4 | yes (`api/test/health-ready.test.js`) | pass |
| T5 | yes (`api/test/health-ready.test.js`) | pass |
| T6 | yes (`api/test/firestore-rules.test.js`) | pass |
| 7 existing (`app`, `config`, `errors`) | yes, unchanged (`git diff main -- api/test`: additions only) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, E10 | pass |
| R2 | T2, E11 | pass |
| R3 | T3, E1 | pass |
| R4 | T4, T5, E8, E9, E11 | pass |
| R5 | T6, E4, E5, E7 | pass |
| R6 | clean install + `npm --prefix api test` (13/13, exit 0, emulators stopped) | pass |
| R7 | E1 (emulators via `run emulators`, `.env` copied from the example, `run dev`) | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `npm --prefix api run emulators`; `api/.env` from `.env.example`; `npm --prefix api run dev`; `curl -i /api/health/ready` | 200 `{"status":"ready"}`, security headers | 200 `{"status":"ready"}`, `nosniff` and CSP present | pass |
| E2 | `curl /api/health` with the emulators up | 200 `status: ok` | 200 `{"status":"ok","uptimeSeconds":1}` | pass |
| E3 | `POST /api/health/ready` | 404 in the error format | 404 `{"error":"Route POST /api/health/ready does not exist"}` | pass |
| E4 | REST GET of `households/x` on the emulator, no `Authorization` | 403 | 403 `PERMISSION_DENIED` (`false for 'get'`) | pass |
| E5 | REST list of collection `households`, no `Authorization` | 403 | 403 `PERMISSION_DENIED` (`false for 'list'`) | pass |
| E6 | REST create with `Authorization: Bearer fake` | refused, nothing written | 400 `invalid jwt` | pass |
| E7 | user signed up on the Auth emulator; REST create and get with its ID token | 403 for both (deny all, signed in or not) | 403 `false for 'create'`, 403 `false for 'get'` | pass |
| E8 | kill the emulators; `curl /api/health/ready` | 503 `{"error":"Database unavailable"}` within about 3 s; cause only in the server log | 503 with exactly that body after 3.1 s; log: `timed out after 3000 ms` with stack, nothing in the body | pass |
| E9 | `curl /api/health` with the emulators down | 200 | 200 | pass |
| E10 | restart the emulators; call `/ready` again, without restarting the API | 200 again | first call after the restart 503 (timeout), next call 200 in 4 ms | pass |
| E11 | `PORT=3001 node src/server.js` with no `.env` (no project ID); `/ready`, `/health` | API starts; 503 fixed body; liveness 200 | starts; 503 `{"error":"Database unavailable"}`; log `FIREBASE_PROJECT_ID is not set`; 200 | pass |
| E12 | Emulator UI while `run emulators` runs | http://127.0.0.1:4000 answers | 200 | pass |
| E13 | the four manual curls in `README.md` (`/api/health`, `/api/missing`, invalid JSON, body over 100 kB) | 200, 404, 400, 413 in the error format | 200, 404, 400, 413 with the documented messages | pass |

Cleanup: API servers, emulators and Java stopped (no listener on 3000, 3001, 4000, 8080, 9099); no `.env` was used for E13; `api/.env` and the new `api/firebase-debug.log` deleted; emulator data was in memory only; `git status` clean.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| After the Firestore emulator (or database) comes back, the first `/ready` call can still answer 503 (timeout) while the client reconnects; the next call answers 200 | low |
| A terminal or agent process started before the JDK install does not see `java`; `npm --prefix api test` then fails until it is restarted | low |

## Decision

pass: continue with task-gitops.
