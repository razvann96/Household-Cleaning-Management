---
task: ui-gestures
artifact: pr
branch: ui-gestures
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/67
---

# feat(web): touch gestures on chore and plan rows

## Summary

On a phone, a member can now long-press a chore row on the Room page or a Today plan row to open its ⋮ menu. They can also swipe a plan row to the right to record Done without aiming at the small buttons. The row follows the finger over a "Done" backdrop, and letting go past 40% of the row width records Done through the existing path, so the Undo snackbar appears as usual. Mouse and keyboard behaviour, and the existing buttons, are unchanged.

## Changes

- `web/src/components/ChoreRow.vue`: the ⋮ menu is now controlled by `v-model="menuOpen"`. Vuetify's `v-touch-hold` (touch only, 500 ms) on the card opens it. The binding is `null` on the All chores page, so those rows have no hold.
- `web/src/components/PlanRow.vue`:
  - Long-press opens the same menu (Partial, Skipped, Postponed, Yesterday).
  - `@touchstart.stop` on the Done button, so a slow press on Done still records Done instead of opening the menu.
  - The row content sits in a new `div.swipe-content` over an `aria-hidden` Done backdrop. A constant `SWIPE` object for `v-touch` locks the axis after 10 px, moves the row only to the right and emits `done` past 40% of the width. `@touchcancel` resets the row.
  - Scoped CSS: `touch-action: pan-y`, a 0.2 s snap-back, and no animation under `prefers-reduced-motion`.
  - Pending rows ignore both the hold and the swipe.
- Tests: `web/src/components/__tests__/ChoreRow.spec.js` (T1, hold opens Edit, Delete, History); new `web/src/components/__tests__/PlanRow.spec.js` (T2 hold; T3 swipe past 40% emits `done` once and the row follows the drag; T4 short, leftward and vertical swipes emit nothing; T5 a pending row ignores swipe and hold).
- About 145 changed lines of production code in 2 files, ignoring whitespace (a new wrapper div re-indents the content rows). No new dependency and no API or i18n change.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (emulators seeded, Chrome DevTools device mode with touch at 360 px, or a phone):

- Today: hold a plan row for about 500 ms → its menu with the four other states opens, with no text selection. A short tap does nothing.
- Today: swipe a row right past about 40% → Done is recorded and the Undo snackbar appears. "Undo" restores the row.
- Today: a short swipe, a leftward swipe or a mostly vertical drag records nothing. The row snaps back and the page scrolls.
- Today: holding the Done button records Done and opens no menu. A swipe that starts on the Done button does not move the row (by design).
- Room page: hold a chore row → Edit, Delete, History. All chores page: a hold does nothing.
- "Emulate prefers-reduced-motion: reduce": the row snaps back without animation. On desktop, a mouse drag or a long click does nothing.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- TD-ui-gestures-F2: `touch-action: pan-y` on plan rows turns off pinch-zoom for gestures that start on a row. Fix: `pan-y pinch-zoom`. Accepted in review.
- TD-ui-gestures-F3: a two-finger rightward drag on a plan row records Done (confirmed in testing, E16). Fix: reset and return when `touches.length > 1`. Accepted in review.
- PlanRow has 217 lines, slightly over VUE-1's "about 200" (review F1, nit).

## Follow-ups

- None
