---
task: households-write-api
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: households-write-api, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 → Steps 1–7, T1–T8 |
| One logical increment; existing behavior keeps working | pass | Unchanged since round 1: Step 0 hash and `seed-generate` guard the seed refactor |
| Within the increment budget (files, lines, dependencies) | pass, at the limit | The C1 fix adds a group count (~8 lines) to `build.js`; still about 300 lines in 9 code files, no new dependency. Round 1 advice stands: cut Step 2 first if development goes over |
| Testable: essential tests mapped to requirements, commands given | pass | T4 now asserts the spread (90-day group's latest due day ≥ 45 days out) |
| Concise: under about 200 lines, snippets only for critical parts | pass | 203 lines |
| Follows `docs/standards/` (rule IDs) | pass | DATA-1, DATA-5, DATA-6, DATA-9, API-5, API-9, SEC-5, SEC-9, JS-8 |
| Consistent with `docs/ARCHITECTURE.md` | pass | Decisions listed for task-doc-updates |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | None needed; debt moves stated |
| Snippets correct and secure | pass | `firstDueAt` checked against `dates.js` and `recurrence.js`: `today` is a day key, `addDays` takes and returns one, `startOfDay` and `nextDueAt` get the right types |
| Risks identified | pass | |

C1 check, house template (groups from round 1): offset `floor(slot × E / k)` is at most E − 1, distinct for k ≤ E (steps of E/k ≥ 1) and covers every day for k > E. 90-day group (k = 12): 0, 7, 15, … 82; 180-day (k = 5): 0, 36, 72, 108, 144; 3-day (k = 7): 0, 0, 0, 1, 1, 2, 2. Daily: today.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

Round 1: C1 resolved (Step 4 formula, two passes in `buildNewHousehold`, T4 spread assertion). Both round 1 suggestions taken (`.toDate()` in Step 6, no-Faker header in `build.js`).

## Suggestions

- Step 4 prose names `firstDueAt(recurrence, slot, today, timeZone)`, the snippet has `groupSize` as a third parameter; implement the snippet's signature.
- Fixed rules ignore `slot`/`groupSize`; pass them anyway or give them defaults, whichever reads simpler.

## Decision

approved: development can start.
