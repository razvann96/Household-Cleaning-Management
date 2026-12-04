---
task: firestore-connection
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: firestore-connection
roadmap_item: firestore-connection
---

# Scope: Firestore connection, readiness check and emulators

## Goal

The API can reach Cloud Firestore through one Admin SDK module, `GET /api/health/ready` tells whether the database answers, browsers are denied direct access by the security rules, and the API tests run on the Firestore and Auth emulators.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `api/src/db/firestore.js` initializes the Admin SDK once, on first use, and gives the rest of the API the Firestore database (DATA-4); the emulator when `FIRESTORE_EMULATOR_HOST` is set, otherwise the key from `GOOGLE_APPLICATION_CREDENTIALS` | Given the emulator and a project ID, when a test writes a document through the module and reads it back, then it gets the same data, and a second call returns the same database instance |
| R2 | `loadConfig` reads the Firebase project ID (`FIREBASE_PROJECT_ID`, optional) and stays the only module that interprets it | Given `FIREBASE_PROJECT_ID=x`, `loadConfig` returns `firebaseProjectId: "x"`; given none, it returns `null` and the API still starts |
| R3 | `GET /api/health/ready` answers 200 `{ "status": "ready" }` when Firestore answers within a timeout (about 3 s) | Given the emulator, when the route is called, then it answers 200 with `status: "ready"` and the security headers |
| R4 | `GET /api/health/ready` answers 503 `{ "error": "Database unavailable" }` (fixed message, API-4) when no project ID is configured, the check fails or it times out; the cause goes only to the server log | Given no project ID, or an injected check that fails or never settles, when the route is called, then it answers 503 with exactly that body, and `GET /api/health` still answers 200 |
| R5 | `firestore.rules` denies every read and write from browsers (SEC-11, D6) | Given the emulator with these rules, when an unauthenticated client reads a document through the Firestore REST endpoint, then the request is refused (403) |
| R6 | `firebase.json` and `.firebaserc` at the repository root configure the Firestore and Auth emulators for the project `demo-household-cleaning`; `npm --prefix api test` runs `node --test` inside `firebase emulators:exec` | Given a fresh `install` and JDK 21, when `npm --prefix api test` runs, then both emulators start, every API test passes, and the command exits with 0 after stopping them |
| R7 | `npm --prefix api run emulators` starts the emulators for development; `api/.env.example` lists `FIREBASE_PROJECT_ID`, `FIRESTORE_EMULATOR_HOST` and `GOOGLE_APPLICATION_CREDENTIALS` with comments | Given the emulators running and `api/.env` from the example, when `npm --prefix api run dev` runs, then `curl http://localhost:3000/api/health/ready` answers 200 |

## Out of scope

- Storage functions per collection (DATA-1) and any real collection: from `chore-catalog-api` and `read-api`.
- Using the Auth emulator: configured now, first used by `auth-api`.
- Emulator data persistence (`--import`/`--export-on-exit`): `seed-data` decides.
- Checking against a real Firebase project: documented as a manual curl step (TEST-8); verified in `deploy` or when the user has a project.
- `firestore.indexes.json` and deploying the rules: `deploy`.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `firebase-admin` 14.5 (Admin SDK) | course stack (D1); Firestore and, later, Auth token checks in one package | large dependency | chosen (the task's one runtime dependency) |
| `@google-cloud/firestore` directly | smaller | a second package for Auth later; not the course's API | rejected |
| `firebase-tools` 15.38 as a devDependency of `api/` | pinned per checkout; `install` provides everything | heavy install; dev-only `npm audit` noise | chosen |
| `firebase-tools` installed globally | lighter `api/` install | unpinned; one more manual prerequisite | rejected |
| Lazy start; `/ready` answers 503 | API and liveness work without Firebase; existing tests unchanged | a configuration mistake shows only at `/ready` | chosen |
| Fail fast at startup without a project ID | mistakes show at once | every run, tests included, needs Firebase configuration | rejected |
| Readiness by `listCollections()` with a timeout (starter) | no document to create; cheap | lists root collections (fine while few) | chosen; planning may pick a single document read instead |
| Rules check by a plain `fetch` to the emulator REST endpoint | no dependency | tests only "deny all", which is all the rules say | chosen |
| `@firebase/rules-unit-testing` | made for rules tests | dev dependency plus the `firebase` client SDK | rejected for now; `realtime-today` may need it |

Sources:

- https://firebase.google.com/docs/emulator-suite/install_and_configure (Java prerequisite, `emulators:exec`)
- https://firebase.google.com/docs/emulator-suite/connect_firestore (Admin SDK uses `FIRESTORE_EMULATOR_HOST`; project ID required)
- https://www.github.com/firebase/firebase-admin-node/discussions/2427 (`FIRESTORE_EMULATOR_HOST` vs other emulator variables)
- `npm view firebase-admin` (14.5.1, Node ≥ 22) and `npm view firebase-tools` (15.38.1), 2026-12-04
- Starter branch: `be/src/db/firestore.js`, `be/firebase.json`, `be/firestore.rules`, `get-readiness.handler.js`

## Constraints and assumptions

- Java is not installed on this machine: task-development installs Temurin JDK 21 (`winget install EclipseAdoptium.Temurin.21.JDK`), as the user asked. The Firestore emulator docs ask for Java 21; the install page still says 11+; we follow 21 (README).
- The first emulator run downloads the emulator binaries (Internet needed once); tests themselves call no Internet service (TEST-5).
- A `demo-` project ID makes the emulators refuse to touch real resources (DATA-7, TEST-4).
- The 503 is answered by the route itself with a fixed message, so D9 ("every 5xx answers 500") stays true for unexpected errors; the 503 is a new decision for `docs/ARCHITECTURE.md`.
- The Firebase CLI run from `api/` is assumed to find the root `firebase.json` (fallback: `--config ../firebase.json`); the test script must set the project ID in a way that works in Windows `cmd` and POSIX shells.
- Existing tests (`app.test.js`, `config.test.js`, `errors.test.js`) keep passing unchanged (TEST-7).

## Impact

- Code areas touched: `api/src/db/firestore.js` (new), `api/src/config.js`, `api/src/routes/health.js`, possibly `api/src/app.js`, `api/package.json`, `api/.env.example`, `firebase.json`, `.firebaserc`, `firestore.rules`; new tests in `api/test/`.
- Blast radius: medium: the test command of the whole API changes and now needs Java; runtime behaviour of existing routes does not change.
- Increment budget: fits (about 100 lines of production code in under 10 files; one runtime dependency, `firebase-admin`).

## Split and placeholders

Not needed.

## Follow-ups

- None

## Open questions

- None
