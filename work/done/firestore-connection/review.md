---
task: firestore-connection
artifact: review
round: 1
plan_version: 2
reviewed_commit: a1835e6    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: firestore-connection, round 1

## Reviewed

- `git diff main...a1835e6`: 20 files, +9392 / -1156 lines; without the lock file and `work/`: 14 files, +249 / -11 (production: 10 files, +136 / -11)
- build: web build passes; test: API 13 passed, 0 failed (inside `emulators:exec`, exit 0, emulators stopped), web 12 passed, 0 failed; lint: no problems
- Run with JDK 21 added to `PATH` by hand: this shell started before the install (as the dev log notes)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `33a7c48` | 1. Java and dependencies | conforms; locked versions of the existing dependencies unchanged; `npm audit` issues are dev-only (`firebase-tools`) |
| 2 | `9b2b333` | 2. Configuration (R2) | conforms; blank value also gives `null`, harmless |
| 3 | `ac37a0d` | 6–7. Firebase files, scripts, `.env.example` + T6 | conforms; moved before step 3 so each commit passes its tests (GIT-3), justified; no `--config`/`cd api` fallback needed (13 tests ran) |
| 4 | `010e754` | 3. Firestore module (R1, DATA-4) + T1 | conforms; project-ID check before the cache (C1); critique suggestion on `deepEqual` applied; see F1 |
| 5 | `11982e4` | 4–5. Readiness route, app and server + T3–T5 | conforms; 503 from the route (D9 intact), check called inside `try`, fixed body (API-4), cause only in the log (SEC-10) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src/db/firestore.js:14` | `getDb("b")` after `getDb("a")` silently returns the database of `a`; the critique's suggested one-line comment (one project per process, by design) was not added | JS-5 | optional: add the comment |

Checked without findings: deny-all `firestore.rules` and its REST test (SEC-11, D6); `demo-` project in tests and scripts (DATA-7, TEST-4, TEST-5); no secrets in `.env.example` (key path commented out; SEC-6); `closeDb()` in every `after` that opens the database; `server.js` keeps `config` local (API-7); existing tests unchanged (TEST-7); emulator `*-debug.log` ignored by git; budget 10 files, about 147 changed lines, one runtime dependency.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none needed, none present)
- Accepted as debt in this review: none

## Decision

approved: continue with task-testing. For task-doc-updates: the dev-only `npm audit` report under `firebase-tools` (increment 1), besides the items in the plan's Interfaces section.
