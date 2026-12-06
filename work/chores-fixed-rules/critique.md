---
task: chores-fixed-rules
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: chores-fixed-rules, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R7 map to Steps 1–4 and T1–T8 |
| One logical increment; existing behavior keeps working | pass | `firstDueAt` and the catalog and seed rules (no `since`) keep `dtstart` = the day; the existing Monday-rule test, `catalog-build` and `seed-*` tests cover them |
| Within the increment budget (files, lines, dependencies) | pass | My estimate is ~180–200 lines in 4 files, above the plan's 145: `recurrence.js` gets about ten helpers plus `firstRuleDay`, ~90–110 lines. No new dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T6 covers the never-matching DAILY/WEEKLY rules from round 1 and bounds their time |
| Concise: under about 200 lines, snippets only for critical parts | pass | 186 lines |
| Follows `docs/standards/` (rule IDs) | pass | SEC-9: allow-list, then a search that stops at the window; API-5: validation before the transaction (`routes/households.js:366`); JS-8: `today` is passed in |
| Consistent with `docs/ARCHITECTURE.md` | pass (user decision) | D37 rejected "a hand-written RRULE subset". `firstRuleDay` is one, limited to the first day. The user accepted this (see Decision). D57 holds, because `since` is a day key |
| No over-engineering | pass | The matcher covers only the allowed parts; `INTERVAL` is left to `rrule` |
| Placeholders recorded, with what removes them | pass | Removes TD-chores-write-api-1 and the placeholder test (`chores-validation.test.js:20`) |
| Snippets correct and secure | pass | I checked these with one-line commands on `rrule` 2.8.1: `MONTHLY;BYDAY=SA;BYSETPOS=1` from 12-06 gives 2027-01-02, `WEEKLY;BYDAY=MO,FR;BYSETPOS=1` from Wed 12-09 gives 12-11, and `YEARLY;BYDAY=1MO` gives 2027-01-04. `toChore` spreads `data` (`db/households.js:426`), so `since` reaches the response. `addDays` exists in `dates.js` |
| Risks identified | pass | Matcher/`rrule` parity, the bounded cost, the open-ended `after()` from `since`, and the race across midnight |

Round 1, C1, resolved: the search is bounded by `toDay` (`firstRuleDay`, no `rrule`); the allow-list is unchanged, so the scope still holds; T6 asserts 400 for `FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30`; the Context bullet and the code comment are corrected; Risks records the residual cost. Both round 1 suggestions were taken up.

## Required changes

None.

## Suggestions

- T3: "every one of them matches within the window" is false. `FREQ=YEARLY;BYMONTH=3,6;BYSETPOS=2` from 2026-12-31 gives `null` from `rrule` (90 ms), because June has no 31st. The test then compares `null` with `null`, which is fine, but fix the comment, or replace the start day for that rule.
- T4 replaces a test that also checks elastic `everyDays: 0`. Keep that half (TEST-7).
- T4/T5 assume today is 2026-12-06, but `TODAY` in `chores-validation.test.js` is 2026-12-05. Either pass a separate context or adjust the expected values (with a Saturday start, `FREQ=WEEKLY` still gives `since` = today).
- T7: the recurrence object needs `type: "fixed"`; `nextDueAt` dispatches on it.
- `toDay` is both a helper and a parameter of `firstRuleDay`; rename one (for example `dayOf(date)`) to avoid shadowing.

## Decision

approved: development can start. The user accepted the deviation from D37: a hand-written first-day matcher that stops at the 730-day window, while `rrule` still computes every later occurrence. task-doc-updates records this as a decision next to D37.
