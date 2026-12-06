---
task: daily-plan-api
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: daily-plan-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R3 Steps 1–3, T4–T6; R4–R7, R11 Steps 5–6, T7–T9; R8 T2; R9 T1; R10 T3 |
| One logical increment; existing behavior keeps working | pass | new routes only; `toProfile` omits an unset `timeBudget`, so the `deepEqual` in `me.test.js:90` still holds |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 7 files, about 180–200 lines (`plan.js` ~75, `validation/users.js` ~30, `db/users.js` ~20, `me.js` ~15, route + imports ~25, store ~10, `app.js` ~1); no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T7's fixtures (second member, overdue chores, a completion at 23:30 yesterday) need direct emulator writes, as `completions-api.test.js:87-98, 447` already does |
| Concise: under about 200 lines, snippets only for critical parts | pass | 175 lines; the snippets cover the time-zone, validation and ranking details |
| Follows `docs/standards/` (rule IDs) | pass | API-2/4/5/9, DATA-5/6/9, JS-8, SEC-5/9, TEST-3; no ESLint rule forbids the nested ternary in `byRank` |
| Consistent with `docs/ARCHITECTURE.md` | pass | the User row already lists `timeBudget` as planned; `recurrence.js` is marked "Reused by daily-plan-api"; Completion `doneAt` semantics match |
| No over-engineering | pass | no new abstraction; greedy packing as the scope chose |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | checked: `checkTimeBudget` rebuilds the object (rejects extra and `__proto__` keys); `tx.update` replaces the whole map; `?? 30` keeps a 0 budget; the weekday comes from the day key (5 Dec 2026 is a Saturday, 22:30Z is 00:30 in Bucharest); the next local midnight is the upper bound; `Date.parse` of a date-only key is UTC; two range filters on one field need no composite index |
| Risks identified | pass | index gap, float ties, shared pool chores |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | | none | |

## Suggestions

- `buildPlan`: sum `c.minutes ?? 0`, as `db/households.js:607` and `completions.js:85` do. Every current write path stores a number, but one bad document would turn `used` and `left` into NaN and send every chore to `later`.
- `dates.js` already has `DAY_MS`. Exporting it avoids a second copy in `plan.js`.
- The route computes `day`, and `buildPlan` computes it again from `now`. Both use the same instant, so this is harmless, but passing `day` in would be simpler.
- TEST-8: task-doc-updates should add curl examples for `PATCH /api/me` and `GET .../plan/today` to `README.md`.

## Decision

Approved: development can start.
