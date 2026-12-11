---
task: history-photo-actions
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: history-photo-actions, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 `canHavePhoto` + T1; R2 menu items + T2; R3 `onPick` + T3; R4 `setPhoto` and the `uploadedAt` watch + T4; R5 dialog + `removePhoto` + T5; R6 catch branches + T6; R7 page snackbar + T3, T5; R8 locales, 44 px, viewer unchanged + T2, T5 |
| One logical increment; existing behavior keeps working | pass | History page only; `HistoryPhoto` code untouched apart from the TODO line; existing specs listed as unchanged |
| Within the increment budget (files, lines, dependencies) | pass | 8 production files; own estimate 150–190 lines (menu component ~100 with dialog, view ~15, locales 16, rest ~30); no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T6, one per requirement group; test, lint and build commands given; manual phone check for the picker |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~190 lines; snippets only for the predicate, the store action and the two handlers |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1/2/3/5/6, JS-7/8/9; TEST-3 (essential tests), TEST-5 (`http.js` and picker mocked) |
| Consistent with `docs/ARCHITECTURE.md` | pass | reuses `photos.js`, `http.js` `del` (204 → `null`), `failureMessage`; no API change (D144–D148) |
| No over-engineering | pass | one new component; no new icons or texts beyond the 7 keys; Replace reuses "Photo added." as R3 says |
| Placeholders recorded, with what removes them | pass | none; TD-completion-photo-ui-1 closed in Step 5 |
| Snippets correct and secure | pass | `pickImage()` runs synchronously before the first `await` (like `TodayNotice.vue`); `setPhoto` maps to new objects, so the `photo?.uploadedAt` watch and `v-if` react; `null` unmounts `HistoryPhoto`, which revokes its URL; `failureMessage` exists in `apiErrors.js` |
| Risks identified | pass | picker activation, stale 404, reload during a request |

Verified in the code: `photoPath`, `uploadPhoto`, `photoFailure`, `pickImage` (`photos.js`); `del` (`http.js:91`); `completions` ref and `days` computed (`stores/history.js`); the watch and `loads > 0` guard (`HistoryPhoto.vue`); `ChoreDeleteDialog.vue` focus pattern; `FakeObserver`/`intoView` call every observer, so a thumbnail mounted after Add photo (T3) also loads; `TodayView.spec.js` partial `photos.js` mock.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

## Suggestions

- Stale 404 on DELETE: the photo is already gone, so `setPhoto(completion.id, null)` before showing the error (or treating it as removed) would avoid a thumbnail that only fails to load. Fine to keep as accepted risk, since R6 is written that way.
- Step 3: import `failureMessage` from `@/apiErrors.js` and `useHistoryStore`/`useHouseholdStore` explicitly; the snippet uses them without listing them.
- T4: reset `createObjectURL` with `mockReturnValueOnce("blob:1").mockReturnValueOnce("blob:2")` inside the test, since the `beforeEach` stub returns `blob:photo-a`.

## Decision

Approved: development can start.
