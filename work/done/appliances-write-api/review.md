---
task: appliances-write-api
artifact: review
round: 1
plan_version: 2
reviewed_commit: a16f996    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: appliances-write-api, round 1

## Reviewed

- `git diff main...a16f996`: 13 files, +1041 / -17 lines (production: 5 files, 270 changed lines)
- build: built; test: 147 passed (API 76, web 71), 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `6df9d7c` | 1. `build.js`: `buildNewAppliance` | conforms; only the appliance's chores reach `scheduleChores` (D55); `buildNewRoom` comment updated |
| 2 | `e8a8bdc` | 2. Validation | conforms (aliases); see F1 |
| 3 | `97d4987` | 3. Storage | conforms; every `tx.get` before any write (DATA-5); `choreCount` from the chore query in all three methods; "has chores" is `ofType` on the query, never `choreCount`; orphan guard with its comment (S2) |
| 4 | `bf4a9ea` | 4. Routes | conforms; `router.param("type")` after `householdId`/`roomId` (SEC-5, SEC-9); exact `cascade === "true"` (D59); `NOT_FOUND` by `result.missing` |
| 5 | `8960f1f` | 5. `RoomView.vue` | conforms; T9 moved here from step 6 (justified, GIT-3) |
| 6 | `ce862f6` | 6. Tests | conforms; T1–T8 each on its own household (TEST-4); T10 closes TD-rooms-write-api-F1 |
| — | — | 7. Note for task-doc-updates | no code; to be done in task-doc-updates (DATA-8 delete rule) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src/validation/rooms.js:1` | The extended header comment is ~117 characters, longer than the ~100-character wrap of the other comments. | — | Optional: rewrap the comment over two lines the next time the file is touched. |

Checked without findings: 401 → 404 → 403 → 400 order on all three routes; a non-catalog `:type` answers 404 before body validation and any read; 409 paths write nothing (T3, T6); rename updates only this room's chores of that type (DATA-8) and keeps the other array entries; cascade keeps completions (D61); tests check each requirement R1–R9 with success and the security/data error cases (TEST-3); no debug output, dead code or unused exports.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; the `TODO`s of TD-rooms-chores-views-2/-F1 and TD-rooms-write-api-F1 are gone from the code)
- Accepted as debt in this review: none (F1 is optional)

## Decision

approved: continue with task-testing.
