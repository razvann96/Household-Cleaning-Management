---
task: firestore-connection
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: firestore-connection

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: step 1 "Java and dependencies"

- Commit: `33a7c48` chore(api): add firebase-admin and firebase-tools
- Changes: `api/package.json` (+ lock): `firebase-admin` ^14.5.1 (runtime), `firebase-tools` ^15.38.1 (dev)
- Decisions: Temurin JDK 21.0.13 installed with `winget` (machine-wide, `C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot`); not part of the commit.
- Tests: none new; the 7 existing pass.
- Review focus: `npm audit` reports 14 issues (13 moderate, 1 high), all under `firebase-tools` (dev only; `npm audit --omit=dev`: 0). `npm audit fix` addresses part of them; the rest only by `--force`, which downgrades `firebase-tools` to 13.x. Not applied.
- Deviation from the plan: none.

## Increment 2: step 2 "Configuration (R2)"

- Commit: `9b2b333` feat(api): read the Firebase project ID from the configuration
- Changes:
  - `api/src/config.js`: `firebaseProjectId` from private `parseProjectId` (trimmed value, `null` when unset, empty or blank)
  - `api/test/config.test.js`: one new test; existing tests unchanged
- Decisions: a value of only spaces also gives `null` (consequence of trimming).
- Tests: T2: `"demo-household-cleaning"` → same value; unset and `""` → `null`.
- Review focus: none.
- Deviation from the plan: none.

## Increment 3: steps 6–7 "Firebase files" and "Scripts and `.env.example`" + T6

- Commit: `ac37a0d` chore(firebase): run the API tests inside the Firestore and Auth emulators
- Changes:
  - `firestore.rules`: deny all, with the starter's comment
  - `firebase.json`: rules file; emulators auth 9099, firestore 8080, UI 4000, all on 127.0.0.1; `singleProjectMode`
  - `.firebaserc`: default project `demo-household-cleaning`
  - `api/package.json`: scripts `test` (`emulators:exec … "node --test"`) and `emulators`, as in the plan
  - `api/.env.example`: the three Firebase lines from the plan
  - `api/test/firestore-rules.test.js`: new (T6)
- Decisions: the CLI found `../firebase.json` by itself and ran `node --test` in `api/` (test count correct), so neither the `--config` nor the `cd api` fallback was needed.
- Tests: T6: `fetch` to the emulator REST API without `Authorization`: GET → 403, PATCH with a field → 403.
- Review focus: T6 builds the URL from `FIRESTORE_EMULATOR_HOST`, which `emulators:exec` sets; outside it the test fails rather than reaching a real service.
- Deviation from the plan: steps 6–7 come before step 3, and each test lands with the step it covers instead of all in step 8, so every commit passes its tests (GIT-3). Impact: none on the final code.

## Increment 4: step 3 "Firestore module (R1, DATA-4)" + T1

- Commit: `010e754` feat(api): add the Firestore module with a lazy Admin SDK connection
- Changes:
  - `api/src/db/firestore.js`: new; `getDb`, `pingDatabase`, `closeDb` as in the plan snippet
  - `api/test/firestore.test.js`: new (T1)
- Decisions: the comment on `getDb` names `GOOGLE_APPLICATION_CREDENTIALS` and `FIRESTORE_EMULATOR_HOST` (DATA-4), since the code reads neither.
- Tests: T1: a document under `test-firestore-connection/<uuid>` is written and read back equal; a second `getDb` returns the same instance; `getDb(null)` then throws `/FIREBASE_PROJECT_ID/`. `closeDb()` in `after`.
- Review focus: the project-ID check runs before the cache (C1); `closeDb` resets both variables, so a later `getDb` initializes again.
- Deviation from the plan: none (T1 moved here, see increment 3).

## Increment 5: steps 4–5 "Readiness route" and "App and server" + T3–T5

- Commit: `11982e4` feat(api): add the GET /api/health/ready readiness check
- Changes:
  - `api/src/routes/health.js`: `createHealthRouter({ checkDatabase, readyTimeoutMs })` replaces the `healthRouter` constant (its only importer was `app.js`); `GET /` unchanged; `GET /ready` and private `withTimeout`
  - `api/src/app.js`: options `firebaseProjectId`, `checkDatabase`, `readyTimeoutMs` (`READY_TIMEOUT_MS` = 3000); router built per app
  - `api/src/server.js`: `createApp({ firebaseProjectId: config.firebaseProjectId })`, assigned to `app` before `listen`
  - `api/test/health-ready.test.js`: new (T3–T5)
- Decisions: `withTimeout` stays in `health.js` (no new file; the budget is at 10). Each test starts its own app with a `startApp` helper, as TEST-2 does in `before`, because the options differ per test; `after` closes all servers and calls `closeDb()` (T3 opens the database).
- Tests:
  - T3: project ID set → 200 `{ status: "ready" }`, `nosniff`
  - T4: no project ID → 503, body exactly `{ error: "Database unavailable" }`, `console.error` called once; `GET /api/health` → 200
  - T5: check that never settles, 50 ms timeout → 503, same body
- Review focus: the 503 is sent by the route, not the error handler (D9); `checkDatabase()` is called inside the `try`; the log keeps the full error on the server only (SEC-10).
- Deviation from the plan: none.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` (with JDK 21 on `PATH`) | 13 passed, 0 failed; emulators stop, exit 0 |
| test: `npm --prefix web run test:unit -- --run` | 12 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

Size: 136 added, 11 removed lines in the 10 production files (rows 1–10 of the plan); one runtime dependency.

## Notes for testing

- Java: the installer set the machine `JAVA_HOME` and `PATH` (`C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot`), but a terminal or Claude Code process started before the install does not see them: restart it.
- The first emulator run downloads its files to `~/.cache/firebase/emulators`; the Firestore JAR is already there, the Emulator UI is fetched on the first `npm --prefix api run emulators`.
- R7 manual check (not run here): `npm --prefix api run emulators`; copy `api/.env.example` to `api/.env`; `npm --prefix api run dev`; `curl -i http://localhost:3000/api/health/ready` → 200; stop the emulators → 503 within about 3 s, `GET /api/health` still 200.
- The Emulator UI is on http://127.0.0.1:4000 while `run emulators` runs.
