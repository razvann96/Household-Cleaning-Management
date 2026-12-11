---
task: removed-member-redirect
artifact: review
round: 2
plan_version: 1
reviewed_commit: b65aa07    # HEAD when the review started
verdict: changes-requested   # approved | changes-requested
---

# Code review: removed-member-redirect, round 2

## Reviewed

- `git diff main...b65aa07` (without `work/`): 13 files, +322 / -22 lines (production: 8 files, +114 / -14)
- build: built; test: web 389 passed, 0 failed; api: one file-level failure per full run, a different file each time (`seed-demo`, `plan-away-api`, `plan-api`; no assertion fails, about 3 s each). The three files pass when run alone in the emulators (9/9). The branch changes no file in `api/`, so this is load-related flakiness in the environment, not a finding of this task. lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1–6 | `95508b8` … `9911710` | steps 1–6 | reviewed in round 1; unchanged since |
| 7 | `7c9eca7` | test-report F1 | does not fix F1 in the real flow, see F3; the extra production file is justified in the dev log and stays within the budget |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/api/__tests__/http.spec.js:170` | (round 1) The listener can leak into later tests if an assertion fails before `unsubscribe()`. | TEST-4 | Accepted, no change required. |
| F2 | nit | `web/src/stores/household.js:147` | (round 1) `forget()` does not clear `removedNotice`. | — | Accepted as is. |
| F3 | major | `web/src/views/TodayView.vue:41-48`, `web/src/views/__tests__/TodayView.spec.js:322` | The watcher runs **before** `onRecord`'s `catch`, so the error from test-report F1 still stays on Today. The hook calls `dropHousehold` synchronously inside `send()`, before the `throw`. Its synchronous `filter` changes `currentId` right away, because the removed ID is always the current one. That queues the watcher's flush before the rejection reaches `onRecord`. The watcher clears a message that is still `null`, and then the `catch` sets the error. `GET /me` later leaves `currentId` unchanged, so the watcher does not run again. The dev log's claim "currentId changes only after `dropHousehold`'s `GET /me`" is wrong. The new test changes `householdIds` only after the `catch` has run, so it does not reproduce this order. Confirmed with a temporary probe (removed afterwards): a `post` mock that filters `h1` out of `["h2", "h1"]` and then rejects with the `NOT_MEMBER` 403 leaves the alert "Treaba nu a putut fi marcată…" on screen. | — | Make the fix hold in the real order. For example, note `household.currentId` before the request in `onRecord`, and in the `catch` skip the message when `currentId` changed. Keep the watcher for the other sources of `message`, or drop it if it is no longer needed. Rewrite the test in the real order: the `post` mock changes the household before it rejects, as the hook does. Correct the dev-log entry. |

## Previous findings

- F1, F2 (nits, round 1): accepted without change; still open as nits.
- Test-report F1: not fixed (F3).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: none

## Decision

Changes requested: F3 goes back to task-development. Then run task-code-review again, and task-testing reruns E1.
