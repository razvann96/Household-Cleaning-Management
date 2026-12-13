---
task: ui-gestures
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: ui-gestures

## Increment 1: plan step "1. Long-press on ChoreRow (R1)"

- Commit: `26510ee` feat(ui-gestures): open the chore row menu with a touch long-press
- Changes: `web/src/components/ChoreRow.vue`: `menuOpen` ref and `openMenu()`, `v-model="menuOpen"` on the ⋮ menu, `v-touch-hold="overview ? null : openMenu"` on the card; `web/src/components/__tests__/ChoreRow.spec.js`: `touch()` event helper, `afterEach` cleanup (real timers, unmount, empty body), T1
- Decisions: `mountRow` takes a third `options` argument so only T1 mounts with `attachTo: document.body`; the six existing tests are unchanged
- Tests: T1 dispatches `touchstart` on the card, advances fake timers 500 ms and finds Edit, Delete and History in `document.body` (checked to fail without the component change)
- Review focus: the null binding on the All chores page (`overview`) removes the hold listeners and the callout style
- Deviation from the plan: none

## Increment 2: plan step "2. Long-press on PlanRow (R2, R5)"

- Commit: `0eb16a7` feat(ui-gestures): open the plan row menu with a touch long-press
- Changes: `web/src/components/PlanRow.vue`: `const props`, `menuOpen` ref, `openMenu()` returning early when `pending`, `v-model` on the menu, `v-touch-hold` on the card, `@touchstart.stop` on the Done button with a template comment explaining why; `web/src/components/__tests__/PlanRow.spec.js`: new, with `mountRow`, `touch()` and `hold()` helpers and T2
- Decisions: the early return uses braces (ESLint `curly`), so the R5 note moved to its own comment line
- Tests: T2: a 500 ms hold on the card shows the Partial, Skipped, Postponed and Yesterday items in `document.body`
- Review focus: `@touchstart.stop` on Done: a slow press on the button must not reach the card's hold, which would cancel the button's click
- Deviation from the plan: none

## Increment 3: plan steps "3. Swipe structure in PlanRow (R3)" and "4. Swipe logic in PlanRow (R3, R4, R5)"

- Commit: `23ed237` feat(ui-gestures): record done with a right swipe on a plan row
- Changes: `web/src/components/PlanRow.vue`: `pa-3` moved from the card to a new `div.swipe-content.bg-surface-light` (`ref="content"`, `v-touch="SWIPE"`, `@touchcancel="reset"`, `translateX(offset)`, class `dragging`) that wraps the two content rows; `div.swipe-backdrop.bg-primary` with `v-if="offset > 0"`, `aria-hidden`, Done icon and `today.done`; `SLOP`, `COMMIT`, `offset`, `dragging`, `drag`, `reset()` and the constant `SWIPE` object as in the plan; scoped CSS with `touch-action: pan-y`, the 0.2 s transition, none while dragging and none under `prefers-reduced-motion`; `web/src/components/__tests__/PlanRow.spec.js`: `swipe()` helper (sets `clientWidth` to 300) and T3–T5
- Decisions: ESLint `curly` braces on every early return; critique suggestions: kept `passive: false` (the plan's version, until task-testing shows it is not needed) and `v-if` on the backdrop
- Tests: T3: start 10, move and end at 140 on a 300 px row → `done` once, style `translateX(0px)`; T4: three cases with their own assertion messages: end at +100 → no `done`; a −150 move keeps `translateX(0px)` and its end emits nothing; +30 x / +120 y → no `done`; T5: `pending` row, a T3 swipe and a 500 ms hold → no `done`, no menu items
- Review focus: the `end` callback reads `drag` before `reset()`; `start` resets left-over state from a press that never ended; `preventDefault` only after the x axis is locked; the content's `bg-surface-light` must cover the backdrop at rest (backdrop is absent at rest anyway)
- Deviation from the plan: steps 3 and 4 share one commit, since the structure binds `offset`, `SWIPE` and `reset`, which only exist with the logic. PlanRow has 217 lines, not about 165: the `curly` braces add about 15 lines and the scoped CSS about 25. It is slightly above VUE-1's "about 200"; splitting the swipe into a composable was rejected by the plan (one caller). Size: `git diff -w --stat main` gives 139 insertions and 6 deletions in the two components (the plan estimated about 90); `git diff --stat` shows about 260 because the new wrapper div re-indents the two content rows

## Increment 4: tests for the drag follow and the vertical axis lock

- Commit: `3d1f806` test(ui-gestures): check the drag follow and the vertical axis lock
- Changes: `web/src/components/__tests__/PlanRow.spec.js`: T3 and T4 only
- Decisions: none
- Tests: T3 now also checks mid-drag that the content shows `translateX(130px)` and the backdrop exists (R3 "follows the swipe"); T4's vertical case moves +150 x / +250 y, past the 120 px threshold, and checks `translateX(0px)` before the end, so only the axis lock stops it
- Review focus: none beyond the tests
- Deviation from the plan: T4's vertical case uses +150 x / +250 y instead of the plan's +30 x / +120 y, which stayed under the threshold and so did not test the axis lock

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 450 passed, 0 failed (59 files); PlanRow.spec.js rerun after increment 4: 4 passed; the API is untouched, so `npm --prefix api test` was not rerun |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | web: no problems; API untouched |
| build: `npm --prefix web run build` | succeeds |

## Notes for testing

- Start the API and web dev server as in `AGENTS.md`; use Chrome DevTools device mode (touch) at 360 px, or a phone on the same network.
- Room page: hold a chore row 500 ms → Edit, Delete, History. All chores page: a hold does nothing.
- Today: hold a plan row → the four other states; swipe right past ~40% → Done and the Undo snackbar; short, leftward and vertical swipes record nothing and the page scrolls.
- A press or swipe that starts on the Done button does not move the row (by design); the button records Done.
- Check with "Emulate CSS prefers-reduced-motion: reduce" that the row snaps back without animation, and on desktop that a mouse drag or long click does nothing.
- If no diagonal scroll is seen during a swipe, the critique suggests that the default passive listeners may be enough; report it rather than change it.
