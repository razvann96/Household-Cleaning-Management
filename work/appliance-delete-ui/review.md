---
task: appliance-delete-ui
artifact: review
round: 2
plan_version: 1
reviewed_commit: 3dcdd2c    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: appliance-delete-ui, round 2

## Reviewed

- `git diff main...3dcdd2c`; new since round 1: `6a0e16f` (`SignInView.spec.js`, +6 / -4) and the dev log; no production code changed
- test: web 109 passed, 0 failed; lint: no problems
- build not rerun: only a test file changed since round 1's build; API untouched

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1–6 | `45c5726` … `c084c13` | plan steps 1–6 | reviewed in round 1, unchanged |
| 7 | `6a0e16f` | test report F1 | conforms; only `waitFor`'s timeout (10 s) and the test's timeout (15 s, above the wait) change, the assertion is the same; the comment states why; outside the plan by the user's decision recorded in the test report |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/views/RoomView.vue` (204 lines) | The page is just past "about 200 lines" | VUE-1 | Accepted as debt in round 1: split `RoomView` in the next task that changes it |
| F2 | nit | `web/src/views/RoomView.vue:189` | The new comment line is 115 characters | — | Optional, not done: wrap it over two lines |

## Previous findings

| ID | Status |
| --- | --- |
| F1 | accepted as debt (round 1), unchanged |
| F2 | optional nit, not changed |
| Test report F1 | fixed by `6a0e16f`; the test passes in the full suite |

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: none new (F1 from round 1)

## Decision

Approved: the fix round changes only the timeouts of the failing test, with the assertion intact, and the whole web suite passes. Continue with task-testing.
