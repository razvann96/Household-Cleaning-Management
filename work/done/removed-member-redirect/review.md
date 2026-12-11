---
task: removed-member-redirect
artifact: review
round: 3
plan_version: 1
reviewed_commit: d76c223    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: removed-member-redirect, round 3

## Reviewed

- `git diff main...d76c223` (without `work/`): 13 files, +346 / -22 lines
- build: built; test: web 390 passed, 0 failed; api not rerun (no change in `api/` since round 2, where the failures were environment flakiness only); lint: no problems (api, web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1–6 | `95508b8` … `9911710` | steps 1–6 | reviewed in round 1; unchanged since |
| 7 | `7c9eca7` | test-report F1 | the watcher stays; it now clears only messages shown before a change; the extra production file is justified |
| 8 | `ef0cc30` | review F3 | conforms: `onRecord` reads `currentId` before the request and skips the message when it changed. The hook's `dropHousehold` filter runs inside `send()` before the `throw`, so the check sees the new ID. The F3 test reproduces that order (the `post` mock filters `h1`, then rejects), and the watcher test covers a message already shown |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/api/__tests__/http.spec.js:170` | (round 1) The listener can leak into later tests if an assertion fails before `unsubscribe()`. | TEST-4 | Accepted, no change required. |
| F2 | nit | `web/src/stores/household.js:147` | (round 1) `forget()` does not clear `removedNotice`. | — | Accepted as is. |
| F4 | minor | `web/src/components/TodayNotice.vue:59-60, 79-80`; `web/src/views/TodayView.vue:212` | The Undo and photo-upload errors that `TodayNotice` emits have the same gap as F3. A removed member who presses Undo (or adds a photo) in the snackbar gets a 403 that starts the exit. Then the `catch` emits `today.error.undo` after `currentId` changed, so the new household's Today shows a "no permission" alert. This needs the removal to land within the snackbar's few seconds after a Done. | — | Accepted as debt: task-doc-updates records it in `docs/KNOWN_ISSUES.md`. A later fix can apply the same `currentId` check to the `@message` handler or in `TodayNotice`. |

## Previous findings

- F1, F2 (nits, round 1): accepted without change; still open as nits.
- F3 (major, round 2): fixed by `ef0cc30`; the dev-log entry of Increment 7 is corrected.
- Test-report F1: fixed in code and unit tests (F3); task-testing reruns E1.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F4 (a known limitation, not a placeholder)

## Decision

Approved: continue with task-testing, which reruns E1.
