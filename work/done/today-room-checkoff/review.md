---
task: today-room-checkoff
artifact: review
round: 2
plan_version: 2
reviewed_commit: 164a9da    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: today-room-checkoff, round 2

## Reviewed

- `git diff main...164a9da`: 18 files, +1411 / -31 lines (code: 8 production files, 3 test files)
- build: built (Vite's chunk size warning only); test: web 174 passed, 0 failed; API 143 passed, 0 failed; lint: no problems (API ESLint; web oxlint, ESLint, Prettier)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1–5 | `f7ccd2b` … `3f8f660` | plan steps 1–5 | reviewed in round 1; unchanged since |
| 6 | `678b39b` | FAIL-1 (test report round 1) | conforms; `icon` moved out of `AppNavigation.vue` unchanged as `svgIcon`, nav items only renamed; the checkbox gets a box and a box-with-tick path through `true-icon`/`false-icon`, no icon package (D32); the new test pins one SVG path per row and the tick on the two due rows only. The two extra files are justified in `dev-log.md` |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/components/RoomCheckoffDialog.vue` (232 lines), `web/src/views/TodayView.vue` (212 lines) | Still over "about 200" lines (dialog +10 in this round); size accepted by the user on 2026-12-07 | VUE-1 | Accepted as debt (round 1): split the chore row into a `RoomCheckoffRow` component and Today's snackbar into its own component when either file grows again |
| F2 | nit | `web/src/components/RoomCheckoffDialog.vue:26` | `DUE_COLORS` copied from `ChoreRow.vue` | JS-4 | Accepted as debt (round 1): move it to a shared module used by both |
| F3 | nit | `work/today-room-checkoff/dev-log.md` (Commands) | Unidentified intermittent web test failure during development | TEST-7 | Accepted (round 1); did not recur in task-testing round 1 nor in this review's run |

Checked without findings in round 2: `svgIcon.js` is the old helper byte for byte, so the navigation icons render as before (D32); the SVGs stay `aria-hidden`, the checkbox keeps its label and the 44 px rule; the app-wide missing `v-select` arrow is left to the known issues, as the test report asks.

## Previous findings

| ID | Status |
| --- | --- |
| F1 | accepted as debt, still open |
| F2 | accepted as debt, still open |
| F3 | accepted, not reproduced |
| FAIL-1 (test report round 1) | fixed in `678b39b`; covered by the new `TodayView.spec.js` test; the visual check stays with task-testing |

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F1, F2, F3 (from round 1)

## Decision

approved: continue with task-testing, which checks in the browser that every row draws a box, ticked or not, and that the navigation icons look as before.
