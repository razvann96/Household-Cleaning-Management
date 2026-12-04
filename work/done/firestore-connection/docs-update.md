---
task: firestore-connection
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/4
---

# Documentation update: firestore-connection

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | features: readiness check, deny-all rules, emulators; requirements: JDK 21 install and first download, real project not needed for development; configuration: `FIREBASE_PROJECT_ID`, `FIRESTORE_EMULATOR_HOST`, `GOOGLE_APPLICATION_CREDENTIALS`; run: `npm --prefix api run emulators` first; test: API tests run inside the emulators; API manual checks: `/ready` curl (emulators up, down, back; real project) and the rules 403 (TEST-8) | `scope.md`, `plan.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | API modules: `app.js`, `server.js`, `config.js`, `routes/` updated, new `db/firestore.js`; new "Firebase configuration" table (`firebase.json`, `.firebaserc`, `firestore.rules`); D19 `firebase-admin`, D20 lazy start, D21 503 from the route outside D9, D22 `listCollections` with 3 s timeout, D23 `firebase-tools` dev dependency and `emulators:exec`, D24 rules tested by REST `fetch` | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | item 4 done with the PR; item 9 (`seed-data`) decides emulator persistence; item 23 (`deploy`) adds `firestore.indexes.json` and the readiness check on the real project | `scope.md` (out of scope), `pr.md` |
| `docs/TECH_DEBT.md` | none: no placeholders; review nit F1 not accepted as debt | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-firestore-connection-1 (first `/ready` after reconnect may answer 503), -2 (`java` not seen by a terminal started before the JDK install), -3 (`npm audit`: 14 dev-only advisories under `firebase-tools`) | `test-report.md`, `review.md` (increment 1) |

## Proposed standards changes

- `docs/standards/api.md`, API-3: add a row `503 | a dependency the API needs (the database) is unavailable; used by the readiness check` (D21). Humans only: proposed to the user, not applied.

The task files move to `work/done/firestore-connection/` in the same commit.
