---
task: read-api
artifact: review
round: 1
plan_version: 1
reviewed_commit: ffa2246
verdict: approved
---

# Code review: read-api, round 1

## Reviewed

- `git diff main...ffa2246`: 6 code files (4 production, 2 test), about +385 / -1 lines of code, plus task files
- build: none (the API has no build step); test: 31 passed, 0 failed (emulators, Java 21); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `551dcb9` | 1. Day-boundary helper | conforms; T1 checks exact strings near local midnight |
| 2 | `a4493b8` | 2. Storage module | conforms; explicit pick keeps `memberIds` out (API-9); never-due sort correct; `getDb` inside methods (D20) |
| 3 | `508dcbf` | 3 and 4. Router and mount | conforms; `router.param` rejects a bad id before any read (SEC-9); `due` array and empty string give 400 (API-4); router mounted before `notFound` |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src/db/households.js:55` | `toChore` spreads all stored fields (`...data`), so a field added later to chore documents would be exposed unfiltered; the plan chose this on purpose | API-9 | none now; consider an explicit pick when chores get internal fields |

## Previous findings

First round.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (`TD-read-api-1`, `api/src/routes/households.js:7`)
- Accepted as debt in this review: F1 (nit)

## Decision

approved: continue with task-testing.
