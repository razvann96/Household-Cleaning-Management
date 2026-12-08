---
task: chores-multi-sort
artifact: review
round: 1
plan_version: 1
reviewed_commit: 3b5e3bf    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: chores-multi-sort, round 1

## Reviewed

- `git diff main...3b5e3bf`: 18 files, +1024 / -21 lines (production: 10 files, +321 / -1)
- build: built (only the existing chunk-size warning); test: API 155 passed, 0 failed; web 234 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `292be84` | 1. `choreSort.js` | conforms; `null` handled before the `desc` flip, title tie-break never flipped, `DEFAULT_SORT` returned as a copy. The T4 array-case deviation is justified (the plan's behavior text wins over its Tests row) |
| 2 | `78b5248` | 2. `ChoreRow.vue` prop `overview` (+ step 6 `pages.*`) | conforms; default `false` leaves the Room page's row unchanged; `RouterLink` imported locally. Splitting step 6 over two commits is justified. See F1 |
| 3 | `68f7b40` | 3. `ChoreSortBuilder.vue` | conforms; every change assigns a new array (JS-8), remove disabled for the last criterion, Add disabled with no free key, 44 px targets. Size deviation recorded; see F2, F3 |
| 4 | `70c70b0` | 4. `ChoresView.vue` | conforms; URL is the only source of the sort, `router.replace`, four states as on the other pages. T5–T8 check R1, R6, R7, R9 |
| 5 | `3076b18` | 5. Route and navigation (+ step 6 `nav.chores`) | conforms; lazy `requiresAuth` route (VUE-4); App.spec changes only follow R2, the `/rooms` active-link case is kept inside the new `it.each` (TEST-7) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/components/ChoreRow.vue:115` | The room link is inline text in the details line, so its touch target is one text line high, under 44 px. Planned this way and flagged in the dev log | VUE-6 | Accepted as debt: give the room link a 44 px target (for example a small chip or a padded link) in a later task |
| F2 | minor | task size | 321 production lines against the budget's "about 300" (+7 %), mostly Prettier wrapping in `ChoreSortBuilder.vue`; still 10 files and no dependency | AGENTS.md budget | Accepted: within "about"; no change |
| F3 | nit | `web/src/components/ChoreSortBuilder.vue:50` | The toggle's `aria-label` ("Room, ascending. Change the direction.") does not contain its visible text "1. Room", so a voice-control user who says what they see may not hit it (WCAG 2.5.3, label in name) | VUE-6 | Accepted as debt: start the label with the visible text, e.g. "{n}. {key}, {direction}. …" |

## Previous findings

None (first round).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; TD-today-room-checkoff-F2 stays open as planned)
- Accepted as debt in this review: F1, F2, F3

## Decision

approved: continue with task-testing. The manual checks still open in the dev log (five bottom-navigation items at 360 px, the builder wrapping, back and forward after reload) belong to task-testing.
