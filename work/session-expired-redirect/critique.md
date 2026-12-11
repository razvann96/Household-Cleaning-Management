---
task: session-expired-redirect
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: session-expired-redirect, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R7 mapped to Steps 1–5 and T1–T8; R6 button path now protected (C1) |
| One logical increment; existing behavior keeps working | pass | button sign-out, uid watch in `App.vue`, `signIn()` failure path unchanged |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: ~80 lines in 6 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T3b added for C1; existing tests named exist (`App.spec.js`, `SignInView.spec.js`, `householdExit.spec.js` as model) |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~180 lines |
| Follows `docs/standards/` (rule IDs) | pass | VUE-3 (no store/router in `http.js`), VUE-5 (translated notice) |
| Consistent with `docs/ARCHITECTURE.md` | pass | same `onApiError` listener pattern as `householdExit.js` (`watchRemoval`) |
| No over-engineering | pass | `toSignIn` now module-private |
| Placeholders recorded, with what removes them | pass | none; stale push entry goes to KNOWN_ISSUES |
| Snippets correct and secure | pass | `leaving` guard in `endSession()` and listener; `user = null` before the await serializes concurrent 401s; `meta.requiresAuth` exists on protected routes (`router/index.js`) |
| Risks identified | pass | first-navigation 401, listener order, 401 inside `signOut()` |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

Round 1: C1 resolved (Step 1 `if (leaving) return;`, Step 2 note, test T3b).

## Suggestions

- `leaving` must be reset in a `finally` in `signOut()` (the plan says so): `signIn()`'s catch relies on `signOut()` possibly throwing, and a stuck `leaving = true` would silence every later 401.

## Decision

approved: development can start.
