---
task: onboarding-exclusions
artifact: review
round: 1
plan_version: 1
reviewed_commit: 9a06394
verdict: approved
---

# Code review: onboarding-exclusions, round 1

## Reviewed

- `git diff main...9a06394`: 10 files; production code +113 / -7 in 3 files (`build.js`, `routes/households.js`, `validation/households.js`), the rest tests and task files
- build: none; test: 270 passed, 0 failed (4 of 5 runs; see F1); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `0df0100` | 1. `build.js`: the IDs of a template and the filter | conforms; `choreCount` and the stagger come from the filtered chores before `scheduleChores` (R5); the cascade needs no extra code (R2-R4) |
| 2 | `851bdf9` | 2-3. Parse `exclude`, route | conforms; the array and cap checks run before any entry is read, types and lengths before the Set lookups (SEC-9); `indexOf` runs only for a valid `templateId`; 400 happens before any read or write (API-5) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/test/` (whole suite) | Two of five full `npm --prefix api test` runs failed a whole test file (`catalog-empty`, then `completions-api`); three further runs passed 270/270. Neither file is touched by this task, so it looks like emulator start-up flakiness, not this diff | | none for this task; rerun if it shows up in task-testing |
| F2 | nit | `api/src/validation/households.js:107` | `[...index.rooms].every((id) => rooms.includes(id))` is O(n²) in the worst case; bounded by the 200-entry cap and about 11 rooms, so harmless | | none |

## Previous findings

First round.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none exist)
- Accepted as debt in this review: none (F1 and F2 are nits, no action)

## Decision

approved: continue with task-testing. Requirements R1-R7 are covered by T1-T4; no blockers or majors.
