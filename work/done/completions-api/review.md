---
task: completions-api
artifact: review
round: 1
plan_version: 2
reviewed_commit: b12263e    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: completions-api, round 1

## Reviewed

- `git diff main...b12263e`: 16 files, +1258 / -36 lines (production: 8 files in `api/src` plus `api/package.json`)
- build: none (`web/` unchanged); test: 119 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `04f3802` | 1. Bounded next-day search | conforms; the loop ends (each off-phase pass moves `from` past the found day's whole period, and `searchRuleDay` stops after `toDay`); `periodsBetween` matches rrule's INTERVAL counting per FREQ; both deviations (T15 capped at the window, the rrule BYSETPOS bug tested separately) are justified and TD-completions-api-1 is recorded |
| 2 | `dd373c4` | 2. Shared day check | conforms; `isDay` keeps the NaN check before `addDays`, `checkDueOn` behaviour unchanged |
| 3 | `a42a604` | 3. Body parser | conforms; `minutes` / `until` checked only for their statuses, day ranges as in the plan |
| 4 | `4c7c959` | 4. Pure builder | conforms; `doneAt` today = now, earlier = local noon; R6 uses the day of `lastDoneAt` in the zone; chore `minutes` is always set (validated 1–240, default 15), so `partial` cannot give NaN |
| 5 | `997431d` | 5. Store transaction | conforms; reads before writes (DATA-5), `tx.create` on the deterministic ID, empty `changes` not written, stats only for minutes > 0, `toCompletionRecord` is an explicit pick without `previous` (API-9) |
| 6 | `25c48e5` | 6. Route | conforms; validation before any read, `by` from the token and `members` (SEC-2), 404/409 mapping, 201 with `Location`; T1–T12 cover R1–R10, R12, R13 |
| 7 | `f004f04` | 7. Dependency | conforms; `rrule` 2.8.1 moved to `devDependencies`, no `api/src` import left |
| 8 | `e1a4cbf` | not in plan (comments in `validation/rrule.js`) | justified in `dev-log.md`: the old comments were false; comments only |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src/routes/households.js:513` | `Location` names `.../completions/:completionId`, which no GET route serves yet (404). Required by R1 and API-3, and the address is stable | API-3 | none now; the completion read or history route (`history-infinite-scroll`, `completions-undo`) makes it resolve |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (TD-completions-api-1, `recurrence.js` `SEARCH_DAYS`)
- Accepted as debt in this review: F1 (no code change; follows from the scope)

## Decision

approved: continue with task-testing. Size: about 274 code lines plus comments, over the plan's estimate; accepted by the user on 2026-12-06 (`dev-log.md`).
