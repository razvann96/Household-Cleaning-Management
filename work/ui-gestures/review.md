---
task: ui-gestures
artifact: review
round: 1
plan_version: 1
reviewed_commit: dbedb36
verdict: approved
---

# Code review: ui-gestures, round 1

## Reviewed

- `git diff main...dbedb36`: 9 files, +702 / -65 lines (production: 2 files, +139 / -6 ignoring whitespace)
- build: succeeds; test: API 257 passed, 0 failed; web 450 passed, 0 failed (59 files); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `26510ee` | 1. Long-press on ChoreRow (R1) | conforms; a null binding on All chores rows mounts no hold (checked in `touch-hold/index.js`) |
| 2 | `0eb16a7` | 2. Long-press on PlanRow (R2, R5) | conforms; `@touchstart.stop` on Done keeps the press off the card's hold, whose listener is on the card |
| 3 | `23ed237` | 3. Swipe structure, 4. Swipe logic (R3–R5) | conforms; steps merged with a reason; constant `SWIPE` avoids the re-bind in `touch/index.js` `updated`; `end` reads `drag` before `reset()`; see F1, F2, F3 |
| 4 | `3d1f806` | T3, T4 strengthened | conforms; the vertical case now exceeds the threshold, so only the axis lock stops it (justified deviation) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/components/PlanRow.vue` (217 lines) | Slightly over "about 200" lines; about 25 are scoped CSS and the swipe has one caller | VUE-1 | none; split into a composable if the row grows again |
| F2 | minor | `web/src/components/PlanRow.vue:206` | `touch-action: pan-y` also turns off pinch-zoom for gestures that start on a plan row, which covers most of Today on a phone | VUE-6 | `touch-action: pan-y pinch-zoom` (accepted as debt) |
| F3 | minor | `web/src/components/PlanRow.vue:51-90` | The swipe ignores multi-touch: a second finger's `touchstart` restarts the drag from that finger (`v-touch` reads `changedTouches[0]`), so a two-finger rightward drag can record Done; `v-touch-hold` already cancels on two fingers | — | `start`/`move`: `reset()` and return when `originalEvent.touches.length > 1` (accepted as debt) |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none needed)
- Accepted as debt in this review: F1, F2, F3

## Decision

Approved: no blocker or major finding. Continue with task-testing; F2 and F3 can be fixed in a later round or a follow-up, and the manual check should try a pinch-zoom and a two-finger drag on a plan row.
