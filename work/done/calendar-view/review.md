---
task: calendar-view
artifact: review
round: 1
plan_version: 1
reviewed_commit: aff9982    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: calendar-view, round 1

## Reviewed

- `git diff main...aff9982`: 11 files, +843 / -2 lines (code and tests: 6 files, +457 / -2; production: 4 files, +183 / -2)
- build: none (API only); test: API 188 passed, 0 failed; web 241 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `94c845a` | 1. Export a day-key next rule day | conforms; exports `nextOccurrenceDay` itself instead of a `nextRuleDay` wrapper (critique suggestion, justified in the dev log) |
| 2 | `56e3959` | 2. Query parser | conforms; the plan's snippet with braces; the window comment gives the reason (JS-5) |
| 3 | `21bbce7` | 3. Projection | conforms; `parseRule` check instead of try/catch gives the same result; the `fixedDays` loop ends because each `nextOccurrenceDay` result is strictly after the cursor; `since ≤ start` holds because the stored due day only moves forward from `since`; see F1 |
| 4 | `56b9c17` | 4. The route | conforms; the query is parsed before any chore or completion read (SEC-9); reads are skipped when their part of the range does not exist; the completion window ends at the local midnight after `min(to, today)` |

Tests T1–T8 are present and check the requirements: T1 runs at 00:30 local while UTC is the day before; T2b proves far years answer 400 instead of hanging; due entries are checked for exactly the R3 fields (API-9); `done` entries come from `toCompletionRecord`, which picks its fields.

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src/calendar.js:63` | A bad stored fixed rule is skipped, but an elastic chore whose stored `everyDays` is missing or not a number makes `addDays` throw a `RangeError` (500 for the whole calendar), and `everyDays: 0` would loop forever. Writes already enforce an integer 1–365 (`validation/chores.js:48`), so only a corrupt document can do this. | SEC-9 | None required; optionally skip an elastic chore without a positive integer `everyDays`, as `fixedDays` skips a refused rule |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (the task has no placeholder)
- Accepted as debt in this review: none (F1 is a nit with no change required)

## Decision

Approved: continue with task-testing.
