---
task: validation-on-blur-chore
artifact: review
round: 1
plan_version: 1
reviewed_commit: 195d07d
verdict: approved
---

# Code review: validation-on-blur-chore, round 1

## Reviewed

- `git diff main...195d07d`: 9 files (4 in `web/`), +310 / -0 lines; production code 8 lines in 3 files
- build: ok; test: 548 passed, 0 failed (web; API untouched, not rerun); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `f0e783d` | 1-4. events, wiring, tests | conforms; one commit for steps 1-4 is justified in the dev log |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `ChoreMoreOptions.vue:16` | `emit` is declared before `defineProps`, while the file's other macros come after the models; harmless | | none |

## Previous findings

First round.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F1 (nit, no action)

## Decision

approved: continue with task-testing. `checkField` touches only its own entry (R3, R6), Save is unchanged (R5), `checkForm` already gives R4 and the empty due day. T1-T3 cover R1-R4 and R6. Real-browser date-picker blur is left to task-testing, as the dev log notes.
