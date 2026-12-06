---
task: room-completions
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: room-completions, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R10 each map to a step and a test (T1–T9) |
| One logical increment; existing behavior keeps working | pass | new route; `createCompletion` changes only through the `toStoredChore` extraction, covered by `completions-api.test.js` |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 160–190 production lines in 4 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | one test per requirement, T4 a pure unit test; `npm --prefix api test` and lint given |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 150 lines; snippets only for the parser, the split and the transaction reads |
| Follows `docs/standards/` (rule IDs) | pass | API-5 (parse before any read), SEC-9 (`ID_PATTERN` on body IDs), DATA-5 (reads first), JS-8 (pure build with one `at`), API-9 (`toCompletionRecord`), TEST-4 (own uids and households). 201 without `Location` departs from API-3 by the confirmed scope decision (several resources, each ID in the body) |
| Consistent with `docs/ARCHITECTURE.md` | pass | D66 (≤ 100 of ≤ 400 chores; 203 reads, 201 writes), D72 (stored `room.id`), D73 (`<choreId>--<day>`, `tx.create`) |
| No over-engineering | pass | no options beyond the scope; `toStoredChore` removes a duplication the new code would add |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | `splitMinutes` checked by hand against T4: (45,[10,20]) → [15,30], (2,[10×4]) → [1,1,0,0], (7,[10,20,30]) → [1,2,4], (5,[0,0]) → [3,2], [] → []; the parser short-circuits before destructuring `null`; `getAll` keeps request order |
| Risks identified | pass | `getAll` order, retry purity, time zone change |

Verified in code: `buildCompletion`, `minutesFor` (skipped always 0, done uses `minutes ?? chore.minutes`), `checkMinutes`, `collect`, `ID_PATTERN`, `createCompletion`, `toChoreRecord`, `toCompletionRecord`, `NOT_FOUND.room`, `withDue`, the `roomId` param handler.

## Required changes

None.

## Suggestions

- Step 3: `toChoreRecord(id, { ...data, ...changes })` needs each chore's stored data; keep the `built` list index-aligned with the chores passed to `build` (or look them up by `completion.chore.id`) so the pairing is explicit.
- Step 3: guard the stats write on `built.length > 0` as well as `sum > 0`, so `built[0]` is never read on an empty list (`sum > 0` already implies it; a comment is enough).
- task-doc-updates: record the 201-without-`Location` response for a multi-resource POST as a decision in `docs/ARCHITECTURE.md`, since it departs from API-3.

## Decision

approved: development can start.
