---
task: firestore-connection
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Firestore connection, readiness check and emulators

## Summary

Add `firebase-admin` and one module, `api/src/db/firestore.js`, that starts the Admin SDK lazily and exposes the database and a readiness ping (DATA-4). `loadConfig` gains `firebaseProjectId`; `server.js` passes it to `createApp`, which builds the health router with a per-app readiness check. `GET /api/health/ready` answers 200 or a fixed 503. The repository root gets `firebase.json`, `.firebaserc` and a deny-all `firestore.rules`. `npm --prefix api test` runs `node --test` inside `firebase emulators:exec` (Firestore and Auth emulators, project `demo-household-cleaning`).

## Context

- `api/src/app.js`: `createApp({ logRequests })` mounts the constant `healthRouter`; `app.test.js` calls `createApp({ logRequests: false })` and must keep passing unchanged (TEST-7).
- `api/src/routes/health.js`: liveness only; it stays untouched in behaviour.
- `api/src/middleware/errors.js`: turns every 5xx into 500 (D9), so the 503 is answered by the route itself.
- `api/src/config.js`: pure `loadConfig(env)`, frozen result; the only interpreter of configuration (R2). `FIRESTORE_EMULATOR_HOST` and `GOOGLE_APPLICATION_CREDENTIALS` are read by the Admin SDK itself, as DATA-4 describes, not by our code.
- Starter `be/src/db/firestore.js` and `get-readiness.handler.js`: lazy init, `listCollections()` with a 3 s `withTimeout`; ported in a smaller form (no env module, no problem-details).
- firebase-tools `emulators:exec` spawns the script with `shell: true` and no `cwd`, so `node --test` runs in `api/`; it sets `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST` and `GCLOUD_PROJECT` for the child.
- Java is not installed on this machine (`java: command not found`).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/db/firestore.js` | create | `getDb(projectId)`, `pingDatabase(projectId)`, `closeDb()` (R1) |
| 2 | `api/src/config.js` | modify | `firebaseProjectId` (R2) |
| 3 | `api/src/routes/health.js` | modify | `createHealthRouter({ checkDatabase, readyTimeoutMs })` with `GET /ready` (R3, R4) |
| 4 | `api/src/app.js` | modify | new options, builds the health router per app |
| 5 | `api/src/server.js` | modify | passes `config.firebaseProjectId` to `createApp` |
| 6 | `api/package.json` (+ lock) | modify | `firebase-admin`, `firebase-tools`, scripts `test` and `emulators` (R6, R7) |
| 7 | `api/.env.example` | modify | three Firebase variables with comments (R7) |
| 8 | `firebase.json` | create | rules file and emulators (R6) |
| 9 | `.firebaserc` | create | default project `demo-household-cleaning` (R6) |
| 10 | `firestore.rules` | create | deny every browser read and write (R5) |
| 11 | `api/test/firestore.test.js` | create | T1 |
| 12 | `api/test/config.test.js` | modify | T2 (one new test; existing tests unchanged) |
| 13 | `api/test/health-ready.test.js` | create | T3–T5 |
| 14 | `api/test/firestore-rules.test.js` | create | T6 |

## Steps

### Step 1. Java and dependencies

1. Install Temurin JDK 21: `winget install EclipseAdoptium.Temurin.21.JDK`; open a new shell so `PATH` has `java`; `java -version` shows 21.
2. `npm --prefix api install firebase-admin@^14.5.1` and `npm --prefix api install --save-dev firebase-tools@^15.38.1`.

### Step 2. Configuration (R2)

In `loadConfig`, add `firebaseProjectId: parseProjectId(env.FIREBASE_PROJECT_ID)`: the trimmed value, or `null` when unset or empty (`FIREBASE_PROJECT_ID=` in `.env` gives `""`). No other validation: Firebase checks the ID.

### Step 3. Firestore module (R1, DATA-4)

`initializeApp({ projectId })` without a credential uses the application default credentials (`GOOGLE_APPLICATION_CREDENTIALS`), and with `FIRESTORE_EMULATOR_HOST` set the Firestore client goes to the emulator without credentials, so the module needs no branch on either variable. The app is created once per process; a second call returns the cached instance. The project ID is checked before the cache, so a caller without one fails even after another caller has initialized the database (C1).

```javascript
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

let app;
let db;

// Lazy, so the API and its liveness check start without any Firebase configuration.
export function getDb(projectId) {
  // Before the cache: an app without a project ID never gets a database another app opened.
  if (!projectId) {
    throw new Error("FIREBASE_PROJECT_ID is not set");
  }
  if (!db) {
    app = initializeApp({ projectId });
    db = getFirestore(app);
  }
  return db;
}

// Lists the root collections: cheap, and needs no document to exist.
export async function pingDatabase(projectId) {
  await getDb(projectId).listCollections();
}
```

`closeDb()`: if `app` is set, `await deleteApp(app)` (it terminates Firestore) and reset both variables. Tests call it in `after`, so no open client keeps the `node --test` child alive and `emulators:exec` exits (R6).

### Step 4. Readiness route (R3, R4, API-4)

Replace the exported constant with `createHealthRouter({ checkDatabase, readyTimeoutMs })`; `GET /` stays as it is. The route answers the 503 itself because the error handler turns every 5xx into 500 (D9); the cause goes only to the log (SEC-10: a Firestore error carries no secret).

```javascript
router.get("/ready", async (req, res) => {
  try {
    await withTimeout(checkDatabase(), readyTimeoutMs);
    res.json({ status: "ready" });
  } catch (error) {
    console.error("Readiness check failed:", error); // the cause stays on the server
    res.status(503).json({ error: "Database unavailable" });
  }
});
```

`withTimeout(promise, ms)`: `Promise.race` with a timer that rejects with `Error("timed out after <ms> ms")`, cleared in `finally` (as in the starter). Call `checkDatabase()` inside the `try`, so a synchronous throw also gives 503.

### Step 5. App and server

`createApp({ logRequests = true, firebaseProjectId = null, checkDatabase = () => pingDatabase(firebaseProjectId), readyTimeoutMs = 3000 })` (`READY_TIMEOUT_MS` constant). The check is bound per app, with no module-level "configured" flag. The database itself is cached per process and shared by apps in one test file, but `getDb` rejects a missing project ID first (Step 3), so a bare `createApp({ logRequests: false })` answers 503 on `/ready` whatever ran before it (TEST-4). `checkDatabase` and `readyTimeoutMs` are test seams only; `server.js` passes `{ firebaseProjectId: config.firebaseProjectId }`.

### Step 6. Firebase files at the root (R5, R6)

- `firestore.rules`: `rules_version = '2'`, `match /{document=**} { allow read, write: if false; }`, with the starter's comment (the Admin SDK bypasses rules; SEC-11, D6).
- `firebase.json`: `"firestore": { "rules": "firestore.rules" }`; `emulators`: `auth` 127.0.0.1:9099, `firestore` 127.0.0.1:8080, `ui` enabled on 127.0.0.1:4000 (started only by `emulators:start`), `"singleProjectMode": true`. No indexes file (out of scope).
- `.firebaserc`: `{ "projects": { "default": "demo-household-cleaning" } }`.

### Step 7. Scripts and `.env.example` (R6, R7)

- `"test": "firebase emulators:exec --only firestore,auth --project demo-household-cleaning \"node --test\""` (double quotes work in `cmd` and POSIX shells; the tests pass the project ID explicitly, so no env syntax is needed). The CLI finds `../firebase.json` by searching upwards; if it does not, add `--config ../firebase.json`. If the test count shows `node --test` ran outside `api/` (the CLI switched to the root), use `\"cd api && node --test\"` as the command (works in `cmd` and POSIX shells).
- `"emulators": "firebase emulators:start --only firestore,auth --project demo-household-cleaning"` (no `--import`/`--export-on-exit`: `seed-data`).
- `.env.example`, active as copied, so R7 works with the emulators:

```
# Firebase project; the demo- prefix keeps the emulators away from real resources
FIREBASE_PROJECT_ID=demo-household-cleaning
# Firestore emulator started by `npm run emulators`; remove this line to use the real project
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
# Real project only: path of the service-account key, kept outside the repository
# GOOGLE_APPLICATION_CREDENTIALS=C:/keys/household-cleaning-admin.json
```

### Step 8. Tests

Write T1–T6 below; every emulator test uses the project `demo-household-cleaning` and documents under its own collection (`test-firestore-connection`, `test-firestore-rules`) with a random ID (TEST-4); files that touch Firestore call `closeDb()` in `after`.

## Interfaces and data

| Method and path | Response |
| --- | --- |
| `GET /api/health/ready` | 200 `{ "status": "ready" }` when `listCollections()` answers within 3 s; 503 `{ "error": "Database unavailable" }` when no project ID is set, the check fails or it times out; security headers on both |

- Configuration: `FIREBASE_PROJECT_ID` (optional; `loadConfig` → `firebaseProjectId`, `null` when unset); `FIRESTORE_EMULATOR_HOST`, `GOOGLE_APPLICATION_CREDENTIALS` read by the Admin SDK.
- Module: `getDb(projectId)` → `Firestore` (throws without a project ID), `pingDatabase(projectId)`, `closeDb()`. `config` exists only in `server.js`: the project ID reaches the rest of the API as the `firebaseProjectId` option of `createApp`, which binds it into whatever needs the database (here the readiness check); later tasks pass it the same way to the storage modules (DATA-1).
- Dependencies: `firebase-admin` ^14.5.1 (runtime, Node ≥ 22); `firebase-tools` ^15.38.1 (dev).
- No data model change; no collection is created outside tests.
- For task-doc-updates: a new decision "readiness answers 503 from the route, outside D9", API-3 has no 503 row (standards are humans-only), and the README curl for `/api/health/ready` (TEST-8).

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/firestore.test.js` | a document written through `getDb` is read back with the same data; a second `getDb` call returns the same instance; `getDb(null)` then still throws (C1) | R1 | new |
| T2 | `api/test/config.test.js` | `FIREBASE_PROJECT_ID=x` → `"x"`; unset or `""` → `null` | R2 | new |
| T3 | `api/test/health-ready.test.js` | `createApp({ logRequests: false, firebaseProjectId: "demo-household-cleaning" })` → 200 `{ status: "ready" }` with `nosniff` | R3 | new |
| T4 | `api/test/health-ready.test.js` | the failing-check case: `createApp({ logRequests: false })` (no project ID, so the default check throws) → 503, body exactly `{ error: "Database unavailable" }`, error logged (`console.error` mocked); `GET /api/health` on the same app → 200; passes before or after T3 | R4 | new |
| T5 | `api/test/health-ready.test.js` | `checkDatabase: () => new Promise(() => {})`, `readyTimeoutMs: 50` → 503 with the same body (`console.error` mocked) | R4 | new |
| T6 | `api/test/firestore-rules.test.js` | `fetch` without `Authorization` to `http://${FIRESTORE_EMULATOR_HOST}/v1/projects/demo-household-cleaning/databases/(default)/documents/test-firestore-rules/<id>`: GET → 403; PATCH with a field → 403 | R5 | new |
| – | `app.test.js`, `config.test.js`, `errors.test.js` | the 7 existing tests, unchanged | TEST-7 | existing |

Commands:

- `npm --prefix api test`: both emulators start; `node --test` reports **13 tests, 13 pass** (7 existing + 6 new; a lower count means the tests ran in the wrong directory); the command exits with 0 and the emulators stop (R6).
- `npm --prefix api run lint`: no output.
- `npm --prefix web run test:unit -- --run` and `npm --prefix web run lint`: unchanged, still pass.
- R7, manual: `npm --prefix api run emulators`; copy `api/.env.example` to `api/.env`; `npm --prefix api run dev`; `curl -i http://localhost:3000/api/health/ready` → 200 `{"status":"ready"}`. Stop the emulators: within about 3 s → 503 `{"error":"Database unavailable"}`, `GET /api/health` still 200.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| None | – | – |

## Size

- Production code: about 115 changed lines in 10 files (rows 1–10; the lock file does not count); new runtime dependencies: `firebase-admin`
- Increment budget: fits (10 files is the limit)

## Risks

- Java missing, or `PATH` not refreshed after the install: the emulators refuse to start; open a new shell and check `java -version` before Step 8.
- The first emulator run downloads the emulator JARs (Internet once); later runs are offline (TEST-5).
- An open Firestore client keeps `node --test` running, so `emulators:exec` never ends: `closeDb()` in every `after` that used `getDb`.
- Port 8080, 9099 or 4000 already taken: the emulators say so at start; change the port in `firebase.json` and `.env.example` together.
- `listCollections()` against an unreachable host may retry instead of failing: the 3 s timeout bounds it (T5 covers the timeout path).

## Changes since the previous version

| Change | Answers |
| --- | --- |
| `getDb` checks the project ID before the cache (Step 3 snippet); Step 5 no longer claims nothing is shared; T1 asserts `getDb(null)` throws after caching; T4 passes in any order | C1 |
| Interfaces: how the project ID reaches later storage modules (through `createApp`) | C1 |
| T4 named the failing-check case; T3 `logRequests: false`; T5 mocks `console.error`; Step 7 `cd api` fallback | suggestions |
