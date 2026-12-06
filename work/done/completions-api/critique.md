---
task: completions-api
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: completions-api, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R13 mapped in Files and Tests. R11 "done before `since` → stays `since`" now holds for every shape: the early return comes before any search |
| One logical increment; existing behavior keeps working | pass | Seed and catalog rules have no `since` and INTERVAL 1: anchor = day, period 0 is the day's own period, as with `dtstart` = day before. `firstRuleDay` keeps its behaviour (the split only moves the loop) |
| Within the increment budget (files, lines, dependencies) | pass | My estimate stays about 285 lines in 6 source files plus `package.json`; no new runtime dependency (`rrule` moves to dev). Close to the cap: development should not add extras |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T15; T13 now covers C1's shape. T15 relies on the 20 shapes at `api/test/recurrence.test.js:45-66`, which exist |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 220 lines, of which 9 are the changes table; see suggestion |
| Follows `docs/standards/` (rule IDs) | pass | DATA-3, DATA-5, DATA-9, API-5, API-9, SEC-5, SEC-9, 201 + `Location` |
| Consistent with `docs/ARCHITECTURE.md` | pass | D37 (changes, recorded by task-doc-updates), D61, D70; the D60 citation is replaced by the scope constraint |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | none; follow-ups named |
| Snippets correct and secure | pass | `nextOccurrenceDay`: termination holds (each pass moves `from` past the found period; `searchRuleDay` stops at `toDay`); INTERVAL regex matches `parseRule`'s 1–99 without leading zeros (`validation/rrule.js:7,17`); `periodsBetween` by Mondays matches `rrule`'s Monday weeks. Verified: `toIso`/`toDate` (`db/households.js:9-10`), `recursiveDelete` in `replaceHousehold` (`db/households.js:469`) removes `stats`, `members[uid].name` (`catalog/build.js:30`), `router.param("choreId")` (`routes/households.js:107`), `checkDueOn` (`validation/chores.js:92`) |
| Risks identified | pass | time zone race, `previous` of a record-only completion, no `stats` in the seed |

## Required changes

None. Round 1's C1 is resolved: Step 1 returns `since` when `since > day` (after the allow-list check), and T13 adds `FREQ=WEEKLY;BYDAY=MO,FR;BYSETPOS=1` done before `since`.

## Suggestions

- The plan is about 220 lines (AGENTS.md rule 7: about 200). Fine for this round; a further revision should trim rather than grow.
- A `postponed` completion for a day before `lastDoneAt` (R6) records only, so `until` has no effect and the response still answers 201. Consistent with R6; a short code comment in `buildCompletion` saves a reviewer the question.
- In T15, build `rrule`'s expected value with the same `withDefaults` source as the code (`dtstart` = `since`), as the plan says; do not reuse the existing test's `interval: 1` override.

## Decision

approved: development can start.
