---
task: member-settings-ui
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: member-settings-ui, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R11; R8 now also covers a same-uid re-sign-in in the same tab (C1 resolved) |
| One logical increment; existing behavior keeps working | pass | existing PATCH tests (T5), `put("/me")` test (T14) and App switch test (T15) updated; `forget()` only clears `loadedFor`, so `state` and the D84 gate behave as before |
| Within the increment budget (files, lines, dependencies) | pass | own estimate ~270–285 lines; 9 code files + 2 translation files, the user kept the task whole on 2026-12-07; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T16 map every requirement; T16 is the C1 case; manual check 2 states the same uid |
| Concise: under about 200 lines, snippets only for critical parts | pass | 228 lines, slightly over; snippets limited to validation, store, R8 watches |
| Follows `docs/standards/` (rule IDs) | pass | SEC-2, SEC-9, API-5, API-9, DATA-6, JS-8, VUE-6, VUE-7, TEST-8 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D17 replacement and D43 extension listed for task-doc-updates; D84 respected |
| No over-engineering | pass | `forget()` is three lines; no new layer |
| Placeholders recorded, with what removes them | pass | none; `digestTime` unread until `daily-digest`; closes TD-web-layout-shell-2 |
| Snippets correct and secure | pass | checked against the code: the guard (`router/index.js:62-70`) calls `ensureLoaded` only for a signed-in user on a protected route, so after `forget()` the next sign-in runs `load` and `state` goes `loading` → `loaded`, which fires the existing immediate `household.state` watch in `App.vue`; `updateProfile` never touches `state`, so R9 never triggers R8 |
| Risks identified | pass | out-of-order switcher PATCHes, sign-out during a load, D84, `<html lang>` writers, `step` on `type="time"` |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

Round 1: C1 resolved (Steps 5 and 7, T11, T16, manual check 2).

## Suggestions

- Step 7: put the `uid` watch next to the existing `household.state` watch in `App.vue` with one comment for both, so the R8 flow reads in one place.
- Steps 6 and 8: between a sign-in's `signInWithPopup` and the guard's reload, `household.state` is still `loaded` from the previous session; the switcher and Settings are not reachable then, so no change is needed, but a line in `dev-log.md` helps the reviewer.

## Decision

approved: development can start.
