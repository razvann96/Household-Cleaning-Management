---
task: today-more-states
artifact: review
round: 1
plan_version: 2
reviewed_commit: a892403    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: today-more-states, round 1

## Reviewed

- `git diff main...a892403`: 14 files, +870 / -20 lines (production code: 7 files, 300 changed lines, no new dependency)
- build: built (the existing chunk-size warning only); test: API 143 passed, 0 failed; web 161 passed, 0 failed (22 files); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `8c8bd97` | 1. `planActions.js` | conforms; pure (JS-8), `formatDay` in UTC (D99) and called only with `until` (C1); exporting `formatDay` is justified by the RO test |
| 2 | `f7b88ae` | 2. `PlanRow.vue` | conforms; activator as `ChoreRow` (D96), 44 × 44, labelled, `:disabled="pending"`; `ACTIONS` as plain names with a derived key is simpler than the plan's pairs, same result |
| 3 | `19939b8` | 3. `PostponeDialog.vue` | conforms; `range` null until `day` is a day key, presets and confirm disabled then; confirm checks `isDay` and the range before sending (VUE-7) |
| 4 | `a63eacc` | 4. `plan.js` | conforms; only the body changes, pending, drop, refresh and 409 paths untouched |
| 5 | `a2873d9` | 5. `TodayView.vue`, 6. Translations | conforms; merging Steps 5 and 6 is justified (GIT-3); translations split over the steps that use them, same keys in both files (VUE-5); `TodayView.vue` 169 lines (VUE-1) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/components/PostponeDialog.vue:17` | The range error stays under the date field after the user changes the day to a valid one, until Postpone is tapped again | VUE-7 | None required; optionally clear `error` when `picked` changes |

Checked without findings: the 409 key by action (R7); Undo passes the returned completion for every action (R6); days come only from `plan.day` (D100); the snackbar notice formats a day only for Postpone and follows a language switch; no text outside the locale files; tests T1–T10 check the requirements as planned (TEST-3), the one changed existing test follows the planned key rename (TEST-7); no debug output, dead code or unused files.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none needed; "Did it yesterday" only, by scope)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing. At 360 px, check whether the extra ⋮ button worsens KI-today-ui-1 (dev log, notes for testing).
