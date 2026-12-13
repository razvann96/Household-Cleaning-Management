---
task: account-data-ui
artifact: review
round: 1
plan_version: 1
reviewed_commit: 45709d3    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: account-data-ui, round 1

## Reviewed

- `git diff main...45709d3`: 20 files, +1112 / -17 lines (production code: 8 files, about 324 changed lines; 2 locale files)
- build: built; test: API 257 passed, 0 failed; web 424 passed, 0 failed (58 files); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `717dbc0` | 1. `http.js`: `getFile` | conforms; `send()` adds the SDK token (SEC-3) and runs the error listeners; same origin (SEC-8) |
| 2 | `b817def` | 2. `push.js`: local unsubscribe | conforms; `thisDeviceSubscription` and `unsubscribeThisDevice` never reject; see F4 |
| 3 | `da8b4c6` | 3. `accountExport.js` | conforms; T2, T3 check the name, the link, the delayed revoke and the share results |
| 4 | `0ef1929` | 4. `stores/auth.js` | conforms; popup before any `await` (R6), `leaving` reset on the DELETE error, `accountDeleted` before `user = null`; after it, `watchSession` redirects only when `sessionEnded` and ignores 401s without a user, and `App.vue` only resets the household and theme; see F1 |
| 5 | `70f085b` | 5. `AccountDataSettings.vue` (+ 7. locales) | conforms; both deviations (locales in this commit, the Download button turning into "Save the file") justified in the dev log; navigation kept out of the error path (critique); see F2 |
| 6 | `8b24df2` | 6. Pages | conforms; `SettingsView.spec.js` unchanged and passing |
| — | `2e14442` | test comment (T10) | comment-only fix of the T10 wait reason; recorded in increment 5's notes, not as its own entry (nit, no change) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/stores/__tests__/auth.spec.js:178` | R7's API-error case has no store test: a rejected `del("/me")` must reject, keep `user`, and reset `leaving` (otherwise a later 401 would never show the session-ended notice). T8 covers only the component with a mocked store | TEST-3 | Add one test: `del` rejects `ApiError(403)` → `deleteAccount()` rejects, `user` kept, no sign-out; then `endSession()` sets `sessionEnded` |
| F2 | nit | `web/src/components/AccountDataSettings.vue:128` | The dialog can be closed (Cancel, Esc, outside click) while the popup or the DELETE is pending: Cancel does not stop the delete, and a later failure is shown in a closed dialog. The same as `MemberActionDialog.vue` | — | Optional: `:persistent="deleting"` on the dialog and `:disabled="deleting"` on Cancel |
| F3 | nit | production diff | About 324 changed lines, over the budget's "about 300"; comments included, within the critique's 295–315 estimate plus a few lines, and stated in the dev log | AGENTS.md budget | none |
| F4 | nit | `web/src/push.js:92` | The doc comment of `forgetThisDevice` ("Before the Firebase sign-out … Never rejects (R11)") now sits above the extracted `thisDeviceSubscription()`; `forgetThisDevice` has none | JS-5 | Move the three lines back above `forgetThisDevice` |

## Previous findings

- None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; TD-account-delete-api-1 closed by R9 in `HistoryRow.vue`, for task-doc-updates)
- Accepted as debt in this review: F1, F2, F4 (F3 needs no change)

## Decision

Approved: continue with task-testing. F1 may be added in a later fix round if task-testing sends the task back; the manual check should also confirm the iPhone share-sheet path and tell the user about the "Save the file" second tap (critique suggestion).
