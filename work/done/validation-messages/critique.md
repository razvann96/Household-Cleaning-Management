---
task: validation-messages
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: validation-messages, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 to R10 map to Steps 1 to 5 and T1 to T11. Every non-test `catch` in `web/src` that handles an API failure is in the Files table; `AppNavigation` (Firebase sign-out) and the Settings health check are outside R3 |
| One logical increment; existing behavior keeps working | pass | The R9 branches stay: 409 in the room and appliance delete dialogs and in `TodayView.onRecord`, 404 in `chores.remove` and `plan.remove`. The field branches stay as well |
| Within the increment budget (files, lines, dependencies) | over, waived | My count: 18 code files (1 new) and about 120 lines; 12 locale files (2 new, 5 features × 2); no dependency. The scope waives the file overrun ("about 17", user, 2026-12-08). Three size-ruled files may grow by about 5 lines each (see Decision) |
| Testable: essential tests mapped to requirements, commands given | pass | One new test per requirement (T1 to T8). T9 to T11 adjust existing tests. The changed exact-text expectations match the spec lines: `RoomsView:134`, `TodayView:194/215/239/248/666`, `App:255`, `SignInView:109`, `OnboardingView:132` (array `toContain`). The other `toContain` assertions are on strings and keep passing |
| Concise: under about 200 lines, snippets only for critical parts | pass | 177 lines. The snippets are the new module and the SignIn branch |
| Follows `docs/standards/` (rule IDs) | pass | VUE-5: reasons are translated, and the API's `error` text is never shown (T11). VUE-7: field mapping unchanged. JS-8: the module is pure. TEST-3 and TEST-7: test changes are justified by R3 to R7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | `errorStatus` follows the `rooms`, `chores` and `plan` stores. Placing the module in `web/src/` follows `choreForm.js` and `planActions.js`. The 403/404 order matches D44. The `locales/errors/` folder is picked up by the existing glob |
| No over-engineering | pass | Three small functions and one prop. `REASONS` is exported only for T2 (see Suggestions) |
| Placeholders recorded, with what removes them | pass | No placeholders. The 401 sign-out goes to the follow-up `session-expired-redirect`; the two TD entries stay open with new line counts |
| Snippets correct and secure | pass | The `Map` lookup ignores inherited keys. `null`, 5xx and any other status → `server`. `failure instanceof ApiError` guards plain errors. The popup path keeps `signInErrorKey` |
| Risks identified | pass | The risks listed are a missing key, the 401 wording, the generic 409 and `undoAll` reporting a plain `Error` as server |

## Required changes

None.

## Suggestions

- The Size section says "14 locale files", but the Files table gives 12 (2 new, 10 modified). Correct the number in `dev-log.md`.
- `SignInView` does not import `ApiError` yet; the snippet needs that import next to `failureMessage`. `ChoreDeleteDialog` needs `catch (error)` in place of `catch`.
- `REASONS` exists only for T2. T2 could instead list the seven names itself and read them from the locale files, keeping the module's exports to what the views use.
- In the delete dialogs, the object built when the reload fails has no `type`. That is harmless because the template sets `type="error"`, but adding `type: "error"` keeps the object the same shape as `failureMessage`'s.

## Decision

- Size rule: `scope.md` says `TodayView.vue`, `RoomCheckoffDialog.vue` and `SettingsView.vue` must not grow. The user confirmed in this session (2026-12-08) that they may grow by about 5 lines each and that the splits stay with `TD-today-room-checkoff-F1` and `TD-member-settings-ui-F1`. Reason: keep this task focused on the messages.

Approved: development can start.
