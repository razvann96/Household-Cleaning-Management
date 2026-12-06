---
task: completions-api
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: completions-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | fail | R1–R10, R12, R13 covered. R11 "done before `since` → stays `since`" fails for WEEKLY+BYSETPOS (C1) |
| One logical increment; existing behavior keeps working | pass | Seed rules (`WEEKLY;BYDAY=X`, `MONTHLY;BYMONTHDAY=1..28`) pass `parseRule`, have no BYSETPOS and have no `since`, so the new search gives the same results for them. The catalog has no fixed rules |
| Within the increment budget (files, lines, dependencies) | pass | My estimate is about 285 lines (`recurrence.js` about 55: the `searchRuleDay` split, `wholePeriodStart`, `periodsBetween` and the new search, minus the `rrule` code). That is 6 source files plus `package.json`, and no new runtime dependency. Close to the cap |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T15 map to R1–R13; add one case (C1) |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 190 lines |
| Follows `docs/standards/` (rule IDs) | pass | DATA-5 (reads first), DATA-3 (counter), API-9 (`previous` picked out), API-5, SEC-9 (bounded search), 201 + `Location` (api.md) |
| Consistent with `docs/ARCHITECTURE.md` | pass | D61 (copies), D70 (`since`), D37 changes (`rrule` becomes a dev dependency; task-doc-updates records it). See the suggestion on D60 |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | none needed; the follow-ups are named |
| Snippets correct and secure | fail | `nextOccurrenceDay` skips `since` when the day is before it (C1). Everything else checks out: `toIso`/`toDate` exist (`db/households.js:9-10`), `FieldValue` is imported as in `db/users.js:1`, `tx.create` inside a transaction is valid, and a merged `set` of `{ minutes: { [uid]: increment } }` increments one nested key. There is no import cycle (`validation/rrule.js` imports nothing) |
| Risks identified | pass | the time zone race, `previous` of a record-only completion, no `stats` in the seed |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 1, Tests T13 | When `since > day`, the search starts at the Monday of `since`'s week. For WEEKLY+BYSETPOS it can skip `since`. Take `FREQ=WEEKLY;BYDAY=MO,FR;BYSETPOS=1` created Wed 2026-12-02. `since` is Fri 12-04, the first pick of the partial week in `firstRuleDay`. Done on 12-01, the whole week of 11-30 picks Mon 11-30, which is before `from`, so the result is Mon 12-07 instead of `since`. This breaks R11's acceptance criterion: done before `since`, the chore stays due on `since`. TD-chores-fixed-rules-F2 accepts a difference from `rrule` after `since`, not a skipped first due day | Return `since` directly when `since !== undefined && since > day`. `since` is a rule day by construction (D70) and is the anchor, so it has period 0. This also removes the ternary for `from`. Add this rule shape, done before `since`, to T13 |

## Suggestions

- The plan (and scope) cite D60 for "any member may complete any chore". D60 is about rooms (`docs/ARCHITECTURE.md:160`). Cite the scope's constraint instead, and let task-doc-updates record the completion permission as its own decision.
- T14's "in under 100 ms" is a timing assertion that can be flaky on a slow CI machine. Asserting `null` is enough, because a search that walked to the year 9999 would hit the test timeout anyway. If you keep a time bound, make it generous (for example 1 s).
- The plan's Size line says 6 files, but its Files table lists 7. State that `package.json` is the seventh file.

## Decision

changes-requested: run task-planning again, to resolve C1.
