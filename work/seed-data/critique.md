---
task: seed-data
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: seed-data, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R13 mapped to steps; R12 is covered in code but its test does not reach it (C1) |
| One logical increment; existing behavior keeps working | pass | read routes unchanged; `RoomView.applianceLabel` already handles `{ type, name }`; `ChoreRow` shows no text for a fixed rule |
| Within the increment budget (files, lines, dependencies) | pass | own estimate 270–310 lines in 9 files; one runtime dependency (`rrule`), Faker dev only. Close to the limit |
| Testable: essential tests mapped to requirements, commands given | fail | T6 does not test a batch of more than 500 writes (C1); T5 depends on running before T6 (suggestion) |
| Concise: under about 200 lines, snippets only for critical parts | fail | 231 lines; Steps 2, 3 and 6 contain whole implementations (C2) |
| Follows `docs/standards/` (rule IDs) | pass | DATA-1 (store), DATA-7 (guard), DATA-9 (calendar days), JS-8 (pure generator, `now` injected), TEST-7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | household `members` map, room appliances `{ type, name }`, chore and completion fields as in the data model |
| No over-engineering | pass | `demo.js`/`cli.js` split and `log`/`now` injection serve the tests |
| Placeholders recorded, with what removes them | pass | fake member uids → `auth-api` |
| Snippets correct and secure | pass | `startOfDay` re-reads the offset; T1/T2 expected instants checked by hand (25 Oct 2026 is the change day); `RRule.after` is strict; guard runs before `getDb` |
| Risks identified | pass | `rrule` import, `--import` with a missing folder, Ctrl+C on Windows, partial writes, Faker version |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Tests (T6), Step 6 | R12 says a write of more than 500 documents is stored in batches. Batching is per `replaceHousehold` call, but one household never reaches 500 writes: `demo-apartment` has 1 + 7 rooms + 56 chores + about 310 completions (about 375 writes), and the studio fewer. T6's "total > 500" counts both households together, so the second batch of the loop never runs and an off-by-one in the chunking passes unnoticed. | Make one test cover a single `replaceHousehold` call with more than 500 writes: for example call the store directly with a synthetic household of 501+ records in `demo-seed-data` and check the stored counts, or assert that one generated household exceeds 500 writes (only if the generator is changed so it does). Remove the misleading "total > 500" assertion otherwise (TEST-3: one test per behavior). |
| C2 | Steps 2, 3, 6; whole plan | The plan is 231 lines (AGENTS.md rule 7: under about 200), and the snippets for `startOfDay`/`zoneOffset`, `recurrence.js` and `replaceHousehold` are the complete code, not the critical parts (skill step 3: a plan describes the implementation). | Cut to about 200 lines: keep only the lines that carry a decision (the offset re-read in `startOfDay`, the floating-day `dtstart` and `.after()` in `nextOccurrenceDay`, `recursiveDelete` then chunks of `MAX_BATCH`), and describe the rest in one line each. |

## Suggestions

- Catalog records use `id`, not `key` (`catalog.json`: chores and templates have `id`). Name it `catalogId` in Step 4 so the developer does not look for `chore.key`.
- T5 asserts that `households` stays empty in the same project that T6 fills, so it passes only when it runs first (TEST-4). `getDb` keeps the first project ID, so a second project in the same file does not work. Either move T5 to its own test file with its own project, or assert only the return value and the log.
- T4 needs `ID_PATTERN`: say whether the test copies the regular expression or `routes/households.js` exports it.
- Step 5, fixed chores: `nextDueAt(recurrence, cursor, TIME_ZONE)` takes a `Date`; write the call with the real signature.
- The guard could also refuse a `FIREBASE_PROJECT_ID` without the `demo-` prefix (`.firebaserc`, DATA-7); one line, optional.

## Decision

changes-requested: run task-planning again for C1 and C2.
