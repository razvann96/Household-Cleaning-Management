---
task: validation-on-blur
artifact: review
round: 1
plan_version: 1
reviewed_commit: 8ed2bd8
verdict: approved
---

# Code review: validation-on-blur, round 1

## Reviewed

- `git diff main...8ed2bd8`: 6 code files (4 production, 2 specs), +~190 / -~13 lines of code; about 40 production lines
- build: succeeded; test: 542 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `bb1afa9` | 1-3. names, chore title and minutes, tests | conforms; one commit instead of three is justified in `dev-log.md` (specs mix the steps' tests) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `ChoreFormDialog.vue:77` | `checkAll()` runs the full check on every blur to keep one field; cheap and pure, so acceptable | - | none |

## Previous findings

First round.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: none (F1 needs no change)

## Decision

approved: the name check is shared by blur and Save with unchanged error keys; `checkField` merges only the blurred field; Save paths are unchanged; tests cover R1-R9 as planned. Continue with task-testing.
