---
task: chores-fixed-rules
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: chores-fixed-rules, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R7 map to Steps 1–4 and T1–T6 |
| One logical increment; existing behavior keeps working | pass | `firstDueAt` and rules without `since` are unchanged; existing tests cover them |
| Within the increment budget (files, lines, dependencies) | pass | My estimate is ~90–110 lines in 4 production files, with no new dependency |
| Testable: essential tests mapped to requirements, commands given | fail | No test covers a never-matching rule whose frequency is below YEARLY (see C1) |
| Concise: under about 200 lines, snippets only for critical parts | pass | 166 lines |
| Follows `docs/standards/` (rule IDs) | fail | SEC-9: the allow-list lets through rules whose cost has no bound (C1) |
| Consistent with `docs/ARCHITECTURE.md` | pass | D37 (no tzid, floating days, `rrule` only in `recurrence.js`), D57 (`since` is a day key) |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | Removes TD-chores-write-api-1; the placeholder test in `chores-validation.test.js:20` gets replaced |
| Snippets correct and secure | fail | `firstOccurrenceDay` is not bounded by `toDay` (C1). The rest reads correctly: `interval: 1` overrides the parsed interval, `Object.hasOwn` on `PARTS`, the ordinal check and the `dueOn` → start order |
| Risks identified | fail | The CPU-cost risk of the first-day search is missing, and Context states the opposite |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Context (last bullet), Step 2 `firstOccurrenceDay`, Step 1, Tests, Risks | The window does not bound the search. When no day matches, `rrule` iterates periods all the way to year 9999, because `between`'s end bound, its iterator, `until` and `count` all apply only to matched dates. I measured it on `rrule` 2.8.1 from 2026-12-06 to 2028-12-05: `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30` takes 71 ms, MONTHLY 237 ms, WEEKLY 1.1 s, `FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30` 8.1 s and `FREQ=DAILY;BYDAY=MO;BYSETPOS=2` 9.7 s. Adding `until` and `count: 1` still takes 9 s. Every one of these rules passes the planned allow-list, so any member can block the API's event loop for about 9 s per POST (SEC-9: the allowed shapes must also be safe to process). The code comment ("costs one window, not rrule's 9999 years") and Context's "~70 ms" claim are wrong for any frequency below YEARLY. | Make the first-day search cost at most one window for every rule the allow-list accepts. Two ways I see: (a) find the first day without `rrule`'s open-ended iterator, for example by checking each day of the at most 731-day window against the BY parts in a small matcher; (b) tighten the allow-list so that a rule that never matches cannot pass, for example BYMONTHDAY checked against the lengths of the BYMONTH months, and BYSETPOS only with MONTHLY/YEARLY. Option (b) has to cover every empty combination (BYMONTHDAY with BYDAY, such as `BYMONTHDAY=1;BYDAY=-1MO`), which is hard to make complete. Any option that refuses a rule R3 accepts is a scope change and needs the user's confirmation (task-scoping). Add a test in which a never-matching DAILY rule, such as `FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30`, answers 400 `fields.recurrence`. The YEARLY case in T4 finishes fast either way, so it cannot catch this bug. Correct the Context bullet and the code comment, and record the residual cost in Risks. |

## Suggestions

- The same unbounded walk can happen in `nextOccurrenceDay` (`after()` from `since`) when a stored rule's later occurrences, counted with its `INTERVAL` phase, never fall on a matching day. Rules that match once in the window (Feb 29, a fifth weekday) usually recur, but no code guarantees it. Add a line to Risks, and consider using the fix from C1 here too if it fits the budget.
- T1/T2 can be one table-driven test each (`for` over the cases), which keeps them essential (TEST rules) while still listing every case.

## Decision

changes-requested: run task-planning again to resolve C1.
