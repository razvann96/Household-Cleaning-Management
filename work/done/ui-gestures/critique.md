---
task: ui-gestures
artifact: critique
round: 1
plan_version: 1
verdict: approved
---

# Plan critique: ui-gestures, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Step 1/T1; R2 Step 2/T2; R3 Steps 3–4/T3; R4 Step 4/T4; R5 Steps 2 and 4/T5; reduced motion (scope constraint) in Step 3 CSS |
| One logical increment; existing behavior keeps working | pass | `emit("done")` reuses Today's `onRecord` path; `@touchstart.stop` on Done keeps a slow press on the button recording Done; existing specs unchanged |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 2 production files, about 80–100 lines; no dependency (`Touch`, `TouchHold` are in Vuetify 4.3.6's import map, checked) |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T5, one per requirement (TEST-3); touch-event helper, fake timers and cleanup described (TEST-4); manual device check listed |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 150 lines; only the swipe logic is given as code |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (PlanRow 88 → about 165 lines), VUE-5 (reuses `today.done`), VUE-6 (buttons unchanged), JS-5, TEST-3, TEST-4 |
| Consistent with `docs/ARCHITECTURE.md` | pass | UI only; no store, API or data change |
| No over-engineering | pass | no composable for a single caller; no options beyond the scope |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | checked against `vuetify/lib/directives/touch` and `touch-hold`: `updated` re-mounts `v-touch` on a new object (constant `SWIPE` is right), `touch-hold` falsy value removes listeners and an inline handler only swaps options, hold cancels after 10 px and prevents the click after a hold, `v-touch` has no `touchcancel`; `VCard.css` has `position: relative` and `overflow: hidden`; Vue 3.5.47 has `useTemplateRef` |
| Risks identified | pass | tap vs swipe, hold vs swipe, non-passive listener, `touchcancel`, slow press on Done, jsdom limits |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

## Suggestions

- `options: { passive: false }` makes Vuetify's `touchstart` and `touchend` listeners non-passive too, not only `touchmove`. With `touch-action: pan-y` on the content, the browser already refuses horizontal panning; if task-testing sees no diagonal scroll during a swipe, the default passive listeners (and no `preventDefault`) would be simpler. Keep the plan's version if in doubt.
- With `v-if="offset > 0"`, the backdrop disappears at once when a short swipe is released, while the content animates back over the card's own surface. Acceptable; `v-show` or keeping it while the transition runs is only cosmetic.
- T4 checks three cases in one test; keep each case's assertions separate enough that a failure names the case.

## Decision

Approved: development can start.
