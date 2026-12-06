---
task: room-completions
artifact: review
round: 1
plan_version: 1
reviewed_commit: 712ebd3    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: room-completions, round 1

## Reviewed

- `git diff main...712ebd3`: 10 files, +969 / -8 lines (production: 4 files in `api/src`, +252 / -8)
- build: web build passes; test: API 134 passed, 0 failed; web 71 passed, 0 failed; lint: no problems (api and web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `954d8b0` | 1. Parser | conforms: null and non-object entries are refused before `entry.id` is read; IDs checked against `ID_PATTERN` (SEC-9); entries picked to `{ id, status }` (API-5) |
| 2 | `1956f92` | 2. Split and build | conforms: integer remainders, ties by index, all-zero weights split equally; status and share looked up by chore ID, so the filtered list cannot pair a chore with another entry (good choice, recorded) |
| 3 | `04da742` | 3. Store | conforms: household, room, then one `getAll` before any write (DATA-5); foreign or missing chore refuses the whole list; `room.id` decides (D72); one stats write guarded by `sum > 0`; `previous`/`applied` stripped by `toCompletionRecord` (API-9); `toStoredChore` refactor keeps `createCompletion` behaviour (existing tests pass) |
| 4 | `639b980` | 4. Route | conforms: parse before any read; `now()` called once; 404/400 mapping as planned; 201 without `Location` and 200 when nothing recorded, the scope's documented exception to API-3 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| — | — | — | None | — | — |

Notes (no change required):

- `day` comes from the time zone `requireMember` read, the build from the transaction's: the same accepted risk as the single POST (plan, Risks).
- Tests T1–T9 cover R1–R10 with one test per behaviour (TEST-3), own uids and household IDs (TEST-4), behaviour names (TEST-6).

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; no `TODO` in the diff)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing.
