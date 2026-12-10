---
task: daily-digest
artifact: critique
round: 3
plan_version: 3
verdict: approved   # approved | changes-requested
---

# Plan critique: daily-digest, round 3

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R6 (T1, T4, T5), R8 (T4), R9 (T2, T4), R10 (T2, T5), R11 (T6), R12 (T3, T7, manual check) |
| One logical increment; existing behavior keeps working | pass | unchanged from round 2: the route body moves into `loadTodayPlan`; `plan-api`, `plan-away-api` guard it (TEST-7); the timer starts only from `server.js` (API-7) |
| Within the increment budget (files, lines, dependencies) | pass | 7 code files + `package.json`, `.env.example`; ≈300 lines with moved lines counted on both sides (new code ≈250); one dependency `web-push` 4.0.0 |
| Testable: essential tests mapped to requirements, commands given | pass | T5 now opens with `runDigest` on the empty `demo-digest-run` project; `node:test` runs a file's top-level tests in order, so "first test of the file" holds |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~160 lines; two snippets (claim transaction, due check) |
| Follows `docs/standards/` (rule IDs) | pass | API-7, API-9, SEC-6, SEC-10, SEC-11, DATA-5, TEST-4, TEST-7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D83, D98, D112 as in round 2 |
| No over-engineering | pass | the project-ID check in `loadConfig` is one line and prevents a per-minute error log |
| Placeholders recorded, with what removes them | pass | TD-daily-digest-1..3 |
| Snippets correct and secure | pass | the empty-result guard matches the existing one in `getAwayPeriods` (`db/users.js:97`); `parseOptional` exists (`config.js:25`); `server.js` already wraps `loadConfig` in a `try` and has the signal handler the plan extends |
| Risks identified | pass | unchanged from round 2 and still accurate |

## Previous required changes

| ID | Status | Where |
| --- | --- | --- |
| C1 (round 2) | resolved | Step 2 returns `[]` before `getAll`; T5 runs on the empty project first; manual check watches for no error log |

## Required changes

None.

## Suggestions

- `server.js`: declare `let stop;` at module level (the signal handler is registered outside the `if`), so `stop?.()` has a binding when the scheduler is off.
- `digest-run.test.js` deletes its subscriptions at the end of each test; a failing assertion skips that cleanup, so prefer `t.after` (or `afterEach`) so one failure does not cascade into the later tests.

## Decision

approved: development can start.
