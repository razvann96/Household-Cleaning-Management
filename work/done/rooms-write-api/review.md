---
task: rooms-write-api
artifact: review
round: 1
plan_version: 3
reviewed_commit: 8f40098    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: rooms-write-api, round 1

## Reviewed

- `git diff main...8f40098`: 6 code files (5 production, 1 test), +567 / -36 lines; production 290 changed lines (+254 / -36), no new dependency
- build: web build passes (web unchanged); test: 68 passed, 0 failed (API; web unit suite not rerun, `web/` untouched); lint: no problems (API and web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `5bccbba` | 1. `build.js`: `scheduleChores` and `buildNewRoom` | conforms; pure move, `buildNewHousehold` output unchanged (existing tests pass) |
| 2 | `adad8c6` | 2. Validation | conforms; only destructured fields reach `collect`, unknown fields dropped (API-5) |
| 3 | `e32a686` | 3. `createRoom`, 4. `renameRoom` and `deleteRoom` | conforms; reads before writes in every transaction (DATA-5); delete decides on the `room.id` query (KI-read-api-2); `.select()` moved into `roomChores` (justified deviation, same queries) |
| 4 | `be0913c` | 5. Routes | conforms; `roomId` param after `householdId` (SEC-5, SEC-9), cascade only on exact `"true"`, 204 without body, TD-households-write-api-F2 fixed |
| 5 | `79a201a` | 6. Tests and checks | conforms; T1–T8 cover R1–R8; extra checks (ignored `type` on PATCH, `?cascade=yes`, repeated `cascade`) are in scope |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/test/rooms-write.test.js:128` | T1 hard-codes `choreCount: 4`; R1's criterion is `choreCount` = the room's chores, which the test already lists | TEST-3 | compare with `chores.length` (from the `?roomId=` list) instead of the literal |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F1

## Decision

approved: continue with task-testing.
