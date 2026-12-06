---
task: completions-undo
artifact: review
round: 1
plan_version: 2
reviewed_commit: 2c20065    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: completions-undo, round 1

## Reviewed

- `git diff main...2c20065`: 9 files, +592 / -9 lines (production: 3 files, +99 / -9)
- build: not run (`web/` unchanged); test: API 125 passed, 0 failed; web 71 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `1f44f14` | 1. `applied` in `buildCompletion` | conforms; `changes` moved up unchanged, `applied` shares it with the chore update; T1 assertions added; see F1 |
| 2 | `28e825d` | 2. `deleteCompletion` in the household store | conforms; reads before writes (DATA-5); chore read only for a non-empty `applied`, stats only for minutes > 0; `tx.update` skipped for a missing chore (R6); `max(0, …)` with a map key under `merge`; dropping `keys.length` from `restore` is justified (a non-null chore implies keys) |
| 3 | `ffdb83d` | 3. The route | conforms; `isDay` reused; the param handler runs after `householdId` and `choreId` (401, then 404/403, then 404 for the ID); 204 with `end()`; T2–T7 match the plan's table |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src/completions.js:20` | The moved comment still cites "(R6)", a requirement of `completions-api`; this task's R6 (a deleted chore) differs, and `db/households.js` now uses R-numbers of both tasks in adjacent functions | JS-5 | Optional: write "(completions-api R6)" or describe the rule without the ID |

Checked without findings: `applied` never returned (explicit pick in `toCompletionRecord`, response `deepEqual`); the ID guard rejects short, malformed, impossible-date and foreign IDs before any read (SEC-9) and keeps the month slice safe; `sameInstant` treats missing and `null` alike; T2 is not vacuous (done, skipped and postponed without `until` all move `nextDueAt` off the seeded day, `until` defaulting to tomorrow); stats subtracted from `by.uid`, not the caller (T2 undoes as OWNER); concurrent undo serialized by the transaction's reads; decisions cited (D57, D61, D73) say what the comments claim; no leftovers, no new dependency, size 99/-9 lines in 3 files.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; TD-completions-api-F1 stays open, for task-doc-updates)
- Accepted as debt in this review: F1 (nit; no `tech-debt.md` row needed)

## Decision

approved: continue with task-testing.
