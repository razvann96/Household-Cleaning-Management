---
task: validation-on-blur-settings
artifact: review
round: 1
plan_version: 1
reviewed_commit: 587137b
verdict: approved
---

# Code review: validation-on-blur-settings, round 1

## Reviewed

- `git diff main...587137b`: 9 files, +343 / -0 lines (4 web files: 2 components +26, 2 specs +63)
- build: ok; test: 545 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `5584258` | 1-3. Preferences form, digest form, tests | conforms; one commit for all steps, justified in dev-log (tests go with components) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `DigestScheduleForm.vue:28` | The helper allows any field name, but `quietHours` is protected only by the three call sites | | none; accepted |

## Previous findings

First round.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: none (F1 is a nit, no change needed)

## Decision

approved: continue with task-testing. Both `checkField` helpers merge only the blurred field's entry, leave `quietHours` and `timeBudget` alone, reuse the Save checks (one error path, VUE-5/VUE-7), and add no dependency. Tests cover R1-R5 and R7; R6 stays covered by the existing Save tests.
