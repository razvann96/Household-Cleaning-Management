---
task: seed-data
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: seed-data, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R13 mapped to steps and tests; R12 now reached by T6 (two batches in one call); R13 manual |
| One logical increment; existing behavior keeps working | pass | read routes unchanged; only `ID_PATTERN` gains `export`; `test` script unchanged |
| Within the increment budget (files, lines, dependencies) | pass | 10 files, about 295 lines: at the file limit and close to the line limit; one runtime dependency (`rrule` 2.8.1, exists), Faker 10.6.0 dev (exists) |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T8 cover R1–R12; T5 has its own file and project (TEST-4); commands and the R13 manual check given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 187 lines; snippets reduced to the offset re-read, the floating `dtstart` with `.after()` and the batch loop |
| Follows `docs/standards/` (rule IDs) | pass | DATA-1, DATA-7 (emulator host and `demo-` prefix), DATA-9, JS-8, TEST-3, TEST-4, TEST-7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | `members` map, appliances `{ type, name }`, chore and completion copies |
| No over-engineering | pass | `log`/`now`/`env` injection and `MAX_BATCH` export serve the tests |
| Placeholders recorded, with what removes them | pass | fake member uids → `auth-api` |
| Snippets correct and secure | pass | T1/T2 instants rechecked (14 and 21 Oct 2026 are Wednesdays; 25 Oct is the change); `RRule.after` is strict; guard runs before `getDb`; history: latest elastic completion lands on `today + k − everyDays` ≤ −1, so `lastDoneAt + everyDays` = `nextDueAt`; jitter never makes two completions share a day key |
| Risks identified | pass | import form, fixed-rule anchor, `--import` with no folder, Ctrl+C on Windows, partial writes, Faker version |

Verified against the code: `getDb` caches one project per process; `createApp` accepts `firebaseProjectId` and `now`; `loadConfig` returns `firebaseProjectId`; `buildTemplateDocument` selects chores by `roomType` then `appliance`; every catalog chore `id` matches `ID_PATTERN` and has a name in `ro.json` (`catalog.chores`); `firebase.json` is at the root, so `--import=../emulator-data` from `api/` resolves to the root folder; both templates have more than three elastic chores with `everyDays` ≥ 7 for the forced due states.

## Previous required changes

| ID | Status |
| --- | --- |
| C1 | resolved: T6 calls `replaceHousehold` with `MAX_BATCH + 1` completions in one household |
| C2 | resolved: 187 lines, implementation described rather than written out |

## Required changes

None.

## Suggestions

- T6 writes 1 household + 1 room + 1 chore + 501 completions = 504 documents, not 503; fix the number in the test comment.
- T7 compares the stored counts with the generator's: pass the same `now` to `seedDemo` and to `generateDemoHouseholds`, or compare with the counts `seedDemo` logs.
- Keep an eye on the budget: if `seed/households.js` or `seed/history.js` grow past the estimate, move the forced due states into `history.js` as the plan's Size section says before adding an eleventh file.

## Decision

approved: development can start.
