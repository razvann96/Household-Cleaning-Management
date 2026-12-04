---
task: firestore-connection
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: firestore-connection, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R7 map to Steps 2–7, T1–T6 and the manual R7 check |
| One logical increment; existing behavior keeps working | pass | `createApp({ logRequests: false })` still valid; `app.test.js` imports only `createApp`, so dropping the `healthRouter` export breaks nothing |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 120–130 production lines in 10 files (rows 1–10), at the file limit; one runtime dependency (`firebase-admin`) |
| Testable: essential tests mapped to requirements, commands given | pass | 7 existing tests (4 + 2 + 1) + 6 new = 13, as stated; T4 is now order-independent |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 190 lines; snippets only for the module and the route |
| Follows `docs/standards/` (rule IDs) | pass | DATA-4, DATA-7, API-4, SEC-10, SEC-11, TEST-4, TEST-5, TEST-7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D6 and D9 respected; the 503 decision and API-3's missing 503 row are handed to task-doc-updates |
| No over-engineering | pass | `checkDatabase`/`readyTimeoutMs` serve R4's injected check and T5; `closeDb` lets `emulators:exec` exit |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | `getDb` rejects a missing project ID before the cache; `pingDatabase` is `async`, so the throw becomes a rejection caught by the route; fixed 503 message, cause only in the log |
| Risks identified | pass | Java, first download, open client, ports, retrying `listCollections`; emulator `*-debug.log` files are already in `.gitignore` |

## Previous required changes

| ID | Resolved | Notes |
| --- | --- | --- |
| C1 | yes | Step 3 checks `projectId` first; Step 5 corrected; T1 asserts `getDb(null)` throws after caching; T4 passes in any order; Interfaces say how later storage modules get the project ID; no production file added |

## Required changes

None.

## Suggestions

- `getDb("b")` after `getDb("a")` returns the database of `a`; one project per process is the design, so a one-line comment in the module is enough.
- In T1, compare the read-back data with `deepEqual` on `snapshot.data()`, so a Firestore type conversion would show up.

## Decision

approved: development can start.
