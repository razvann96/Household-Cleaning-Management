---
task: firestore-connection
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: firestore-connection, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R7 map to Steps 2–7 and T1–T6 plus the manual R7 check |
| One logical increment; existing behavior keeps working | pass | `createApp({ logRequests: false })` still works; `/api/health` unchanged |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 120 production lines in 10 files (rows 1–10), exactly at the limit; one runtime dependency (`firebase-admin`) |
| Testable: essential tests mapped to requirements, commands given | fail | T4 cannot pass as planned (C1); count 7 + 6 = 13 is right |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 180 lines; snippets only for the module and the route |
| Follows `docs/standards/` (rule IDs) | fail | TEST-4: T4's result depends on T3 running first (C1); DATA-4, API-4, SEC-11, TEST-5, TEST-7 otherwise followed |
| Consistent with `docs/ARCHITECTURE.md` | pass | D6, D9 respected; the new 503 decision is handed to task-doc-updates |
| No over-engineering | pass | `checkDatabase`/`readyTimeoutMs` seams are needed by R4's "injected check"; `closeDb` is needed for `emulators:exec` to exit |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | fail | `getDb` ignores a missing project ID once a database is cached (C1); route snippet correct, fixed 503 message, cause only in the log |
| Risks identified | pass | Java, first download, open client, ports, retrying `listCollections` |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 3, Step 5, T4 | `getDb` checks `projectId` only when nothing is cached. In `health-ready.test.js`, T3 caches the database with `demo-household-cleaning` and `closeDb()` runs only in `after`, so T4's bare `createApp({ logRequests: false })` calls `getDb(null)`, gets the cached database and answers 200, not 503. Step 5's claim "nothing leaks between apps in one test file" is false (R4, TEST-4). | Make a missing project ID fail the readiness check regardless of earlier calls in the process, and make T4 independent of test order. The design is the planner's choice; if it changes `getDb`'s signature, update the Interfaces line on how later storage modules (DATA-1) get the database, since `config` exists only in `server.js`. |

## Suggestions

- R4's criterion names "an injected check that fails": T4 covers it through the default check, so no extra test is needed, but T4's row could say that it is the failing-check case.
- T3 should use `logRequests: false` and T5 should mock `console.error`, so the test output stays clean.
- Step 7: if the 13-test count shows `node --test` ran outside `api/`, name the fallback (for example an explicit test glob or a `cd` into `api/`) next to the `--config ../firebase.json` one.
- The budget has no headroom (10 files): a fix for C1 should not add a production file.

## Decision

changes-requested: run task-planning again.
