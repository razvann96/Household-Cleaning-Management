---
task: chores-fixed-rules
artifact: review
round: 1
plan_version: 2
reviewed_commit: b662e28    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: chores-fixed-rules, round 1

## Reviewed

- `git diff main...b662e28`: 13 files, +896 / -19 lines (production: 4 files, +276 / -14)
- build: web built; test: API 93 passed, 0 failed; web 71 passed, 0 failed; lint: no problems
- Extra check (not committed): `firstRuleDay` against `rrule` on 15 more shapes from 40 start days each (WEEKLY/YEARLY BYSETPOS, `BYMONTHDAY=31`, `BYDAY=2TU,-1FR`, `BYDAY=-5SU;BYMONTH=12`, WEEKLY with BYMONTHDAY…). Same first day everywhere except one case where `rrule`'s day lies beyond the 730-day window, so `null` is correct.

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `7b19429` | 1. Allow-list | conforms: strict `PART` pattern, `Object.hasOwn`, no repeats, ordinal BYDAY only MONTHLY/YEARLY, BYSETPOS needs a BY part; T1, T2 |
| 2 | `aaae198` | 2. `recurrence.js` | conforms; `dayOf` rename and BYDAY intersection justified; bounded loop `start <= toDay`; T3, T7; see F1, F2 |
| 3 | `26e92db` | 3. `validation/chores.js` | conforms; TODO removed, client `since` and extra keys dropped (R7), invalid `dueOn` falls back to today; T4–T6 (T6 asserts the search message and < 1 s) |
| 4 | `0af9cb9` | 4. `buildNewChore` | conforms; `since` first, catalog `firstDueAt` untouched; T8 checks response and stored doc |
| 5 | `fd4c1c2` | 5. Tests | conforms; two negative BYSETPOS rules added to T3 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `api/src/recurrence.js:31` | `nextOccurrenceDay` still calls `rrule`'s open-ended `after()` from `since`. Not on a request path yet (only catalog `firstDueAt` and the seed call `nextDueAt`, both without `since`), but `completions-api` will call it on stored custom rules. The risk is only in `plan.md` Risks; `tech-debt.md` and the project documents do not record it. | SEC-9 | task-doc-updates: record it in `docs/KNOWN_ISSUES.md` (or as a `completions-api` follow-up in `docs/ROADMAP.md`): bound the next-day search there. Accepted as debt. |
| F2 | nit | `api/src/recurrence.js:50` | For WEEKLY with BYSETPOS, `since` equals `rrule`'s first day but may not be an occurrence of `rrule` started at `since` (the first week is then partial): `FREQ=WEEKLY;BYDAY=MO,FR;BYSETPOS=2` from 2026-12-01 gives `since` 2026-12-11, and `rrule` from 12-11 gives 12-18 next. The cadence and the INTERVAL phase stay right, so the plan's Risks sentence "rrule from `since` fills in the same value" holds for the fill-in but not for this shape. | — | None; accepted. |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; `TD-chores-write-api-1` has no match in `api/src`)
- Accepted as debt in this review: F1, F2

## Decision

approved: continue with task-testing. Size 290 production lines in 4 files, within the 300-line budget; no new dependency.
