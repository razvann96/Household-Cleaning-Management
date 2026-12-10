---
task: completion-photo-ui
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: completion-photo-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R6, R10–R12 mapped to steps and tests; R7, R8, R9 deferred to `history-photo-actions` with `TODO(TD-completion-photo-ui-1)`, as the scope's budget note allows (R8 goes too: it needs R7's menu) |
| One logical increment; existing behavior keeps working | pass | `http.js` refactor keeps `request`'s JSON path; existing `http.spec.js` named (TEST-7) |
| Within the increment budget (files, lines, dependencies) | pass | 9 files, ~260 lines (own estimate 250–280), no dependency; see C1 for the effect of a split |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T11 one per requirement path plus security/data errors; jsdom gaps stubbed; manual EXIF and orientation checks listed |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~190 lines; snippets only for `read`, `request`, `shrinkPhoto`, `onAddPhoto` |
| Follows `docs/standards/` (rule IDs) | fail | VUE-1: `TodayView.vue` grows from 238 to ~263 lines without addressing TD-today-room-checkoff-F1 (C1). VUE-2/3/5/6, JS-8, TEST-7 respected |
| Consistent with `docs/ARCHITECTURE.md` | pass | bytes through the API (D144–D146), only `http.js` calls `fetch`; `photos.js` sits beside `planActions.js`, `roomCheckoff.js` |
| No over-engineering | pass | no options or layers beyond the requirements; the stale-load counter and `uploadedAt` watch each fix a named case |
| Placeholders recorded, with what removes them | pass | TD-completion-photo-ui-1 → `history-photo-actions` |
| Snippets correct and secure | pass | verified: `photoStore.read` callers (`households.js:816`), `failureMessage`/`reasonOf` (413 → `errors.server`), `household.currentId` (setup-store computed), `completion.chore.id` (`completions.js:28`), rows keyed by `completion.id`; `toBlob` null and non-JPEG fallback rejected |
| Risks identified | pass | metadata race window, HEIC, large bitmaps, lost Undo after Add photo, `cancel` event support |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Steps 4, Size, Placeholders | `TodayView.vue` is already 238 lines (VUE-1, ~200). `docs/TECH_DEBT.md` TD-today-room-checkoff-F1 says the fix is "split … Today's snackbar into its own component", removed by "the next task that grows either file". This task grows the file by ~25 lines, all in the snackbar, and the plan does not mention that debt | Either move the snackbar (notice text, Undo, the new Add photo) into a component, for example `TodayNotice.vue`, and recount the budget (moved lines count; it must stay ≤ ~300), or, if that does not fit, keep the plan's approach and record the user's decision with its date in the plan and in `tech-debt.md` (TD-today-room-checkoff-F1 grows again), as earlier tasks did |

## Suggestions

- Step 5: `uploadedAt` comes as a JSON string from the API; the watch compares it as-is, which is fine, but say so to avoid a `Date` comparison by mistake.
- T1: name the helper that writes the Firestore record directly (`completionRef(id).update(...)` in `photos-api.test.js`) so development does not add a new fake.
- task-doc-updates: TD-completion-photo-1 is closed by the web app only; another client can still store EXIF. Keep that sentence in the closing note, as Step 1's comment says.

## Decision

changes-requested: run task-planning again for C1.
