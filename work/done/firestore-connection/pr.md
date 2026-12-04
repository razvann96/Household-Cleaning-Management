---
task: firestore-connection
artifact: pr
branch: firestore-connection
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/4
---

# feat(firestore-connection): add the firestore connection, readiness check and emulators

## Summary

The API can now reach Cloud Firestore through one lazily initialized Admin SDK module, and `GET /api/health/ready` tells whether the database answers (200, or a fixed 503). Browsers are denied every direct read and write by deny-all security rules, and the API tests run inside the Firestore and Auth emulators for the project `demo-household-cleaning`.

## Changes

- `api/package.json` (+ lock): `firebase-admin` ^14.5.1 (the task's one runtime dependency) and `firebase-tools` ^15.38.1 (dev); script `test` runs `node --test` inside `firebase emulators:exec --only firestore,auth`, new script `emulators` for development
- `api/src/config.js`: `loadConfig` returns `firebaseProjectId` from `FIREBASE_PROJECT_ID` (trimmed; `null` when unset or blank); the API still starts without it
- `api/src/db/firestore.js` (new): `getDb(projectId)` initializes the Admin SDK once, on first use, and throws without a project ID (checked before the cache); `pingDatabase` lists the root collections; `closeDb` releases the client so `emulators:exec` can exit. The emulator or the service-account key is picked by the SDK from `FIRESTORE_EMULATOR_HOST` or `GOOGLE_APPLICATION_CREDENTIALS`
- `api/src/routes/health.js`: `createHealthRouter({ checkDatabase, readyTimeoutMs })` replaces the `healthRouter` constant; `GET /` unchanged; new `GET /ready` answers 200 `{ "status": "ready" }`, or 503 `{ "error": "Database unavailable" }` when no project ID is set, the check fails or it takes longer than 3 s; the cause goes only to the server log. The route sends the 503 itself, so the error handler's "every 5xx answers 500" rule (D9) still holds for unexpected errors
- `api/src/app.js`, `api/src/server.js`: `createApp` takes `firebaseProjectId` (plus the test seams `checkDatabase`, `readyTimeoutMs`) and builds the health router per app; `server.js` passes the configured project ID
- `firebase.json`, `.firebaserc`, `firestore.rules` (new, repository root): Auth emulator on 127.0.0.1:9099, Firestore on 8080, Emulator UI on 4000; default project `demo-household-cleaning`; rules deny every read and write (the Admin SDK bypasses them)
- `api/.env.example`: `FIREBASE_PROJECT_ID`, `FIRESTORE_EMULATOR_HOST` (active, for the emulators) and `GOOGLE_APPLICATION_CREDENTIALS` (commented out, real project only)
- Tests: `firestore.test.js` (1), `config.test.js` (+1), `health-ready.test.js` (3), `firestore-rules.test.js` (1); the 7 existing tests unchanged
- Size: 10 production files, +136 / −11 lines; Temurin JDK 21 is now a prerequisite of `npm --prefix api test`

## How to test

Prerequisite: Java (JDK 21) on `PATH`, for example `winget install EclipseAdoptium.Temurin.21.JDK`, then open a new terminal. The first emulator run downloads the emulator files once.

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix api run lint && npm --prefix web run lint
npm --prefix web run build
```

Manual checks:

1. `npm --prefix api run emulators`; copy `api/.env.example` to `api/.env`; `npm --prefix api run dev`; `curl -i http://localhost:3000/api/health/ready`: 200 `{"status":"ready"}` with the security headers.
2. Stop the emulators and call `/api/health/ready` again: 503 `{"error":"Database unavailable"}` after about 3 s, the cause only in the server log; `GET /api/health` still answers 200.
3. Start the emulators again, without restarting the API: `/ready` answers 200 again (the first call may still time out while the client reconnects).
4. Without `api/.env` (no project ID): the API starts, `/ready` answers the same 503, `/health` answers 200.
5. With the emulators running, read or write a document through the Firestore REST endpoint without a token, or with a signed-in Auth emulator user's token: 403 `PERMISSION_DENIED`.

Results: API 13 tests (7 existing + 6 new) and web 12 pass; both emulators start and stop, and the command exits with 0; lint reports nothing; the build passes. All 13 exploratory checks passed.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None. Review nit F1, optional and not applied: `getDb("b")` after `getDb("a")` returns the database of `a` (one project per process, by design); a one-line comment in `api/src/db/firestore.js` would say so.

## Follow-ups

- chore-catalog-api, read-api: the first storage functions per collection (DATA-1), which get the project ID through `createApp` as the readiness check does
- auth-api: first use of the Auth emulator, already configured here
- seed-data: emulator data persistence (`--import`/`--export-on-exit`)
- deploy: `firestore.indexes.json`, deploying the rules, and the readiness check against a real Firebase project
- Known issues: after the database comes back, the first `/ready` call can still answer 503 while the client reconnects; a terminal started before the JDK install does not see `java` until it is restarted; `npm audit` in `api/` reports 14 advisories (13 moderate, 1 high), all in the dev dependency `firebase-tools` (`npm audit --omit=dev`: 0)
