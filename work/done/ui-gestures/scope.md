---
task: ui-gestures
artifact: scope
version: 1
status: confirmed
branch: ui-gestures
roadmap_item: new (follow-up "ui-gestures" of ui-ux-polish)
---

# Scope: Touch gestures on chore and plan rows

## Goal

On a phone, a member can long-press a chore row or a Today plan row to open its ⋮ menu, and swipe a plan row to the right to record Done, without aiming at the small buttons.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A touch long-press (Vuetify's default 500 ms) on a Room page chore row opens that row's ⋮ menu (Edit, Delete, History) | Given a chore row on the Room page, when the user holds a finger on it for 500 ms, then its menu opens with the same items as the ⋮ button. |
| R2 | A touch long-press on a Today plan row opens that row's ⋮ menu (Partial, Skipped, Postponed, Yesterday) | Given a plan row on Today, when the user holds a finger on it for 500 ms, then its menu opens with the same items as the ⋮ button. |
| R3 | A plan row follows a horizontal swipe to the right over a "Done" backdrop; letting go past 40% of the row width records Done | Given a plan row, when the user swipes right past 40% of its width and lets go, then Done is recorded as with the Done button, and the existing Undo snackbar appears. |
| R4 | A shorter swipe, a swipe to the left or a mostly vertical move records nothing | Given a plan row, when the user lets go before 40%, or moves left, or moves more vertically than horizontally, then nothing is recorded, the row returns to its place and the page scrolls normally. |
| R5 | No gesture acts on a row whose check-off is pending | Given a plan row whose Done request is in progress, when the user swipes or long-presses it, then nothing is recorded and no menu opens. |

## Out of scope

- Long-press on appliance chips: a tap already opens their menu (the user's choice).
- Mouse gestures: no long-click and no drag-to-Done on desktop (the user's choice); the Done and ⋮ buttons stay on every device for keyboard, screen-reader and desktop users.
- The All chores page (its rows have no menu) and the whole-room check-off dialog.
- Swipe left, or swipes for any action other than Done.
- A hint or tutorial that explains the gestures.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Vuetify 4.3.6 `v-touch-hold` and `v-touch` (already installed) | no new dependency; touch-only by default (`.mouse` adds mouse); suppresses the iOS callout and the Android context menu | `v-touch` gives raw start/move/end data: the row offset and threshold are our own code | chosen |
| VueUse `onLongPress` and `useSwipe` | well-documented composables, a movement threshold | a new dependency for what Vuetify already has; reported scroll conflicts with `useSwipe` | rejected |
| `vue3-touch-events` | tap, hold and swipe in one directive | a new dependency, overlaps Vuetify's directives | rejected |
| Plain swipe with no visual follow | less code | no feedback before the snackbar; accidental Dones are easier | rejected (the user's choice) |

Sources:

- https://www.mintlify.com/vuetifyjs/vuetify/api/directives/touch
- https://v2.vuetifyjs.com/en/directives/touch
- https://vueuse.org/core/onLongPress/
- https://vueuse-cn.github.io/vueuse-cn/core/useSwipe
- https://github.com/vueuse/vueuse/issues/4171
- https://www.npmjs.com/package/vue3-touch-events
- `web/node_modules/vuetify/lib/directives/touch-hold/index.d.ts` (Vuetify 4.3.6, read locally)

## Constraints and assumptions

- Vuetify 4.3.6 is installed with `touch` and `touch-hold` among its directives; the long-press uses the default 500 ms.
- Done keeps going through Today's existing `onRecord(chore, 'done')` path, so Undo, errors and the household check stay as they are.
- With `prefers-reduced-motion`, the row returns to its place without animation; the gestures still work.
- Tests run in Vitest with jsdom, by dispatching touch events on the row.

## Impact

- Code areas touched: `web/src/components/PlanRow.vue`, `web/src/components/ChoreRow.vue`, possibly a small swipe composable in `web/src/composables/`, CSS for the backdrop.
- Blast radius: low: web only, no API or data change, and the existing buttons are unchanged.
- Increment budget: fits (about 3–4 files, well under 300 lines, no new dependency).

## Split and placeholders

None needed.

## Follow-ups

- None

## Open questions

- None
