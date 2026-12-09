---
task: calendar-view
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: calendar-view, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 map to steps 2–4 and tests T1–T8 |
| One logical increment; existing behavior keeps working | pass | new read-only route; `recurrence.js` gains one export, `nextDueAt` unchanged |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 140–160 lines in 4 production files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | one or two tests per requirement; T2b guards the day arithmetic (SEC-9) |
| Concise: under about 200 lines, snippets only for critical parts | pass | 188 lines; snippets only for the parser, the elastic arithmetic and the route |
| Follows `docs/standards/` (rule IDs) | pass | API-4/5/9, SEC-9, JS-8, DATA-9, TEST-4/8 cited and applied |
| Consistent with `docs/ARCHITECTURE.md` | pass | `requireMember` param handler, injected `now`, local-midnight windows as `plan/today` |
| No over-engineering | pass | see suggestion on the `nextRuleDay` wrapper |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | checked below |
| Risks identified | pass | window outside scope, non-rule `nextDueAt`, fixed-rule cost |

Verified against the code:

- `res.locals.household` is set by `requireMember` (`routes/households.js:93`); `plan/today` uses the same `Promise.all` and `startOfDay(addDays(day, 1))` windows.
- `listCompletionsBetween(id, from, to)` is `from <= doneAt < to` and returns `id, chore, room, by, status, doneAt, minutes` (`db/households.js:680`, `toCompletionRecord`); unordered, so the planned sort by `doneAt` is needed.
- `listChores` returns `nextDueAt` as ISO or `null` (`toChoreRecord`).
- `nextOccurrenceDay` throws on a refused rule and returns `since` when `since > day`; with `since ≤ start ≤ cursor` that branch does not fire, and if a stored `since` were later, it would still return a rule day after the cursor, so the loop stays correct and terminates.
- Window bounds: `from ≤ to ≤ today + 730` bounds `from` as well; year `0000` and `9999` are refused before any read.
- Elastic arithmetic: `Date.parse("YYYY-MM-DD")` is UTC midnight, so `gap` is exact; `skip` is 0 when the chore starts inside the range.
- ESLint `curly: all` is on; the plan notes the braces.

## Required changes

None.

## Suggestions

- Step 1: `nextRuleDay` only forwards to `nextOccurrenceDay`; exporting `nextOccurrenceDay` itself is one line less and avoids two names for one function.
- The 365/730-day window goes beyond R2's list; mention it to the user at handoff so the page task (`calendar-view-ui`) knows the limit.

## Decision

Approved: development can start.
