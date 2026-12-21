---
task: today-notice-household-check
artifact: review
round: 1
plan_version: 1
reviewed_commit: 2f54b31    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: today-notice-household-check, round 1

## Reviewed

- `git diff main...2f54b31`: 3 code files (2 production, 1 test), +95 / -8 lines (production +22 / -8)
- build: passed; test: API passed (exit 0, emulators), web 523 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `043478e` | 1. `TodayNotice`: report only for the household of the tap | conforms; every emit after an await goes through `report`, the immediate `emit("message", null)` calls stay direct; `pickImage()` still precedes any await; see F1 |
| 2 | `447279a` | 2. `TodayView`: close the snackbar on a household change | conforms; `TodayNotice` stays mounted (key on the inner `v-snackbar`), so a late `report` still runs |
| 3 | `efc1320` | 3. Tests | conforms; T1/T3 change the store inside the request before the throw, as the F3 Done test; T2 uses a deferred pick and asserts `("h1", expect.anything(), FILE)`; T4 checks `.v-overlay--active` |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/components/TodayNotice.vue:77` | The new comment cites "(R3)" of this task, while the file's other requirement IDs ("(R1)" photo actions, "(R4)" photo state) are from the photo task; the reader cannot tell which R3 is meant | JS-5 | Optional: drop "(R3)" or phrase the reason without the ID ("the member chose the photo for that completion") |

## Previous findings

— (round 1)

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none added; the task closes TD-removed-member-redirect-F4)
- Accepted as debt in this review: none (F1 is a nit, left to the author)

## Decision

Approved: continue with task-testing.
