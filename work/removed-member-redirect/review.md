---
task: removed-member-redirect
artifact: review
round: 1
plan_version: 1
reviewed_commit: 9705252    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: removed-member-redirect, round 1

## Reviewed

- `git diff main...9705252`: 16 files, +664 / -21 lines (production: 7 files, +102 / -13)
- build: built; test: api 251 passed, web 388 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `95508b8` | 1. The error hook in `http.js` | conforms; listeners run synchronously before the throw, status 0 never reaches them (network `catch` throws first); `getBlob` goes through `send()` too; see F1 |
| 2 | `c9eae66` | 2. The notice flag in the household store | conforms (VUE-2); see F2 |
| 3 | `8dfb5c7` | 3. `householdExit.js` | conforms; `dropHousehold` filters the ID synchronously, so later 403s no longer match and the dialog joins `exiting`; path match rejects `/households/h20` for h2 (T4); reload only when started and still on Today with a `currentId` avoids a double load next to `TodayView`'s `onMounted`; TODO(TD-members-manage-ui-1) removed |
| 4 | `2391074` | 4. `App.vue` | conforms; snackbar outside `v-main`, cleanup on unmount; moving `members.removedNotice` here from step 6 is justified (GIT-3) |
| 5 | `95e93b3` | 5. `MemberActionDialog.vue` | conforms; `return` in `catch` still runs `finally`; 403 or 404 on own Leave only, every other failure keeps the message (T8 closes TD-members-manage-ui-F2) |
| 6 | `9911710` | 6. Texts | conforms; gender-neutral Romanian as proposed in TD-members-manage-ui-F1; key parity test passes |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/api/__tests__/http.spec.js:170` | The listener goes into the module-level `Set`; if an assertion or request fails before `unsubscribe()`, it leaks into later tests of the file. | TEST-4 | Optional: unsubscribe in `afterEach` or `finally`. Accepted, no change required. |
| F2 | nit | `web/src/stores/household.js:147` | `forget()` does not clear `removedNotice`: a sign-out right after a removal keeps the snackbar until its timeout (recorded in the dev log). | — | None; accepted as is. |

## Previous findings

- None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; the TODO of TD-members-manage-ui-1 is removed, -F1 and -F2 are closed in code and tests; `docs/TECH_DEBT.md` is left to task-doc-updates)
- Accepted as debt in this review: none (F1, F2 are nits accepted without change)

## Decision

Approved: continue with task-testing. The hook-then-dialog sequence (a removed member's Leave answering 403 starts the exit through the hook, the dialog joins it) has no unit test that runs both together; cover it in the manual check of the plan.
