---
task: session-expired-redirect
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: session-expired-redirect, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | fail | R1–R5, R7 covered; R6 broken in one path (C1) |
| One logical increment; existing behavior keeps working | pass | button sign-out, uid watch in `App.vue`, `signIn()` failure path unchanged |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: ~80 lines in 6 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T8 map to R1–R7; existing tests named exist (`App.spec.js:280`, `SignInView.spec.js:74`) |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~170 lines |
| Follows `docs/standards/` (rule IDs) | pass | VUE-3 (no store/router in `http.js`), VUE-5 (translated notice) |
| Consistent with `docs/ARCHITECTURE.md` | pass | same listener pattern as `householdExit.js` |
| No over-engineering | pass | see suggestion on `toSignIn` |
| Placeholders recorded, with what removes them | pass | none; stale push entry goes to KNOWN_ISSUES |
| Snippets correct and secure | fail | C1 |
| Risks identified | pass | first-navigation 401 and listener order noted |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 1 (`endSession`), Step 2, Tests | A button sign-out with a rejected token: `signOut()` first runs `forgetThisDevice()`, whose `del("/me/push-subscriptions/<id>")` (`push.js:108`) goes through `http.js`. Its 401 reaches the `watchSession` listener while `auth.user` is still set and the route is not `sign-in`, so `endSession()` runs inside `signOut()`: `sessionEnded` becomes true, the watch calls `toSignIn` (replace with `redirect`) while AppNavigation also pushes `sign-in`, and the notice shows after the Sign out button. This breaks R6 ("after the Sign out button it does not") and R4's one-navigation intent. | Make `endSession()` a no-op while a sign-out is running (`if (leaving) return;`, or expose the guard to the listener), say so in Step 1, and extend T3 (or add one test): during `signOut()`, a call to `endSession()` leaves `sessionEnded` false. |

## Suggestions

- `toSignIn` is only used by `watchSession`; keep it module-private unless a test needs it directly.
- T6's "a 401 with no user" case can be a second assertion in the same test, as planned; no separate test needed.

## Decision

changes-requested: run task-planning again.
