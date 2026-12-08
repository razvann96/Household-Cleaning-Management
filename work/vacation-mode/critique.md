---
task: vacation-mode
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: vacation-mode, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R2 Steps 1–3 (T1, T2); R3 by the household `today` in `isAwayOn` (T7); R4 Step 4.2 (T3, T7); R5 Step 4.4 + Step 5 (T4, T8); R6 `heldBack` (T5); R7–R8 (T6) |
| One logical increment; existing behavior keeps working | pass | Without a stored `away`, `absences` is `{}` and `buildPlan` is unchanged; `OTHER` in `plan-api.test.js` has no `users/` doc, which `getAwayPeriods` skips |
| Within the increment budget (files, lines, dependencies) | pass | My estimate: ~120–140 production lines in 6 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | 8 tests, one or two per requirement plus the R2 error cases; commands given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 180 lines; snippets for the parser, the delete sentinel, `getAwayPeriods` and `heldBack` only |
| Follows `docs/standards/` (rule IDs) | pass | SEC-9 (type check first, rebuilt object), API-9 (pick; only periods of others read, none returned), DATA-6, DATA-9 (string compare of day keys, `addDays` in UTC), JS-8 (`buildPlan` stays pure; reads in the route), TEST-4 (own households and uids in T7, T8) |
| Consistent with `docs/ARCHITECTURE.md` | pass | Store owns the `users` collection; route does the reads; plan logic pure |
| No over-engineering | pass | No new route, store or option beyond the scope |
| Placeholders recorded, with what removes them | pass | None needed; UI follow-up named |
| Snippets correct and secure | pass | Verified: `collect` keeps `null` values (`validation/households.js:54`), so `away: null` reaches the store; `toProfile` drops it after the update; `heldBack` with n = 0 never divides; n = 4, k = 2 gives entry days `to+1, to+1, to+2, to+2` (R6 example); `to <= addDays(from, 89)` = 90 days; `isDay` runs before `addDays`, so an impossible month cannot throw |
| Risks identified | pass | Recompute after completions, clearing `away` cancels the spread, UTC-only PATCH check, "overdue" badges, extra `getAll` |

## Required changes

None.

## Suggestions

- Importing `isDay` from `validation/chores.js` into `validation/users.js` makes the pure `plan.js` load `db/firestore.js` (firebase-admin) and `recurrence.js` transitively (`plan.js` → `validation/users.js` → `validation/chores.js`). No cycle and no side effect at import, so it works; if development wants to keep `plan.js` light, `isDay` could move to `dates.js` next to `addDays` (re-exported from `chores.js`), at the cost of one more touched file.
- In Step 5, build `others` from the chores that can be candidates (`due` overdue or today) rather than all chores: fewer profile reads on a household where only upcoming chores are assigned. Optional.
- T2: one invalid non-object (`away: "2026-12-20"` or an array) would document the SEC-9 type check cheaply; fold it into the same test, not a new one.

## Decision

approved: development can start.
