---
task: today-notice-household-check
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: today-notice-household-check, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 → Step 1 `onUndo`, T1; R2 → Step 1 `onAddPhoto`, T2, T3; R3 → captured ID passed to `uploadPhoto`, T2; R4 → Step 2, T4; R5 → existing tests (T5) |
| One logical increment; existing behavior keeps working | pass | Snackbar only; props, model and `message` event unchanged; immediate `emit("message", null)` calls kept |
| Within the increment budget (files, lines, dependencies) | pass | Own estimate: about 15 production lines in 2 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | Four new tests, one per behaviour; test and lint commands given |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~120 lines; two short snippets |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1, VUE-2; TEST-3, TEST-5, TEST-6 |
| Consistent with `docs/ARCHITECTURE.md` | pass | Same capture-and-compare pattern as `TodayView.onRecord` (F3, D203) |
| No over-engineering | pass | One local helper, no new abstraction |
| Placeholders recorded, with what removes them | pass | None needed; closes TD-removed-member-redirect-F4 and KI-removed-member-redirect-1 |
| Snippets correct and secure | pass | Verified: `TodayNotice.onUndo`/`onAddPhoto` as described; `plan.undo` → `remove` builds the path via `householdPath()` before the first await; `household.currentId` falls back to the last ID when `chosenId` is not in the list, so the T2/T4 switch works as in the existing "drops a shown Done error…" test (`TodayView.spec.js:342`) |
| Risks identified | pass | Late emit after close (component stays mounted, key on inner snackbar) and the test fallback switch |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | — | — |

## Suggestions

- After a switch during Undo, `plan.undo`'s `refresh()` loads the new household's plan; this is harmless (it is the plan now shown) and out of scope, but a one-line note in `dev-log.md` would save the reviewer the check.
- T2: assert `uploadPhoto` was called with `"h1"` as its first argument only (`toHaveBeenCalledWith("h1", expect.anything(), FILE)`), so the test does not depend on the completion object's shape.

## Decision

Approved: development can start.
