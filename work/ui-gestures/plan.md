---
task: ui-gestures
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Touch gestures on chore and plan rows

## Summary

`ChoreRow` (Room page only) and `PlanRow` get Vuetify's `v-touch-hold`: a 500 ms touch press opens the row's existing ⋮ menu, now controlled by a `v-model`. `PlanRow` also gets Vuetify's `v-touch`: the row's content follows a rightward drag over a "Done" backdrop, and a release past 40% of the row width emits the existing `done` event, so Today's `onRecord(chore, 'done')`, Undo and errors stay unchanged. Pending rows ignore both gestures. No new dependency, no API change, no new i18n key.

## Context

- `web/src/components/PlanRow.vue`: `v-card tag="li"` with a Done button (`emit('done')`) and a `v-menu` of four actions (`emit('record', action)`); `pending` disables both buttons.
- `web/src/components/ChoreRow.vue`: `v-menu v-if="!overview"` with Edit, Delete, History; `overview` is the All chores page (out of scope).
- `web/src/views/TodayView.vue:169-191`: `@done="onRecord(chore, 'done')"`, `:pending="plan.isPending(chore.id)"`; nothing changes here.
- `vite-plugin-vuetify` auto-imports directives from Vuetify's import map, which lists `Touch` and `TouchHold`; Vitest uses the same Vite config, so specs need no registration.
- `vuetify/lib/directives/touch-hold`: touch-only unless `.mouse`; 500 ms default; cancels after 10 px of movement; prevents the click that follows a hold and Android's context menu; sets `-webkit-touch-callout: none`. A falsy value removes the listeners.
- `vuetify/lib/directives/touch`: `start`/`move`/`end` callbacks get `{ originalEvent, touchstartX, touchmoveX, touchendX, … }`; listener `options` default to `{ passive: true }`. **`updated` tears down and re-mounts when the binding value is a new object**, so the value must be one constant object, not an inline literal (a re-render mid-swipe would otherwise reset it).
- Tests: `ChoreRow.spec.js` mounts with `createAppI18n` and `createAppVuetify()`; `TodayView.spec.js` reads teleported menus from `document.body` with `attachTo: document.body`. No `PlanRow.spec.js` exists yet.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/components/ChoreRow.vue` | modify | `v-model` on the menu; `v-touch-hold` on the card, off on the All chores page (R1) |
| 2 | `web/src/components/PlanRow.vue` | modify | `v-model` menu and `v-touch-hold` (R2); swipe content over a Done backdrop (R3, R4); pending guard (R5) |
| 3 | `web/src/components/__tests__/ChoreRow.spec.js` | modify | T1 |
| 4 | `web/src/components/__tests__/PlanRow.spec.js` | create | T2–T5 |

## Steps

### Step 1. Long-press on ChoreRow (R1)

- Add `const menuOpen = ref(false);` and bind `v-model="menuOpen"` on the existing `v-menu`; the ⋮ activator keeps working as before.
- On the `v-card`: `v-touch-hold="overview ? null : openMenu"`, with `function openMenu() { menuOpen.value = true; }`. A null value means no listeners and no callout suppression on All chores rows.
- Comment the why (JS-5): the buttons stay the path for keyboard, screen readers and mouse; the hold is touch-only by design (scope, out of scope).

### Step 2. Long-press on PlanRow (R2, R5)

- Same `menuOpen` ref and `v-model` on the menu. `props` must now be kept: `const props = defineProps(...)`.
- `v-touch-hold="openMenu"` on the `v-card`, where `openMenu` returns early when `props.pending` (R5).
- `@touchstart.stop` on the Done button: without it, a slow (≥ 500 ms) press on Done would reach the card's hold, open the menu and have its click cancelled by the directive, so the button would no longer behave as before (scope: buttons unchanged). An early return in `openMenu` would not help: the directive still marks the press as held and cancels the click. Side effect: a swipe that starts on the Done button does not move the row (accepted; the button itself records Done).

### Step 3. Swipe structure in PlanRow (R3)

- Move `pa-3` from the `v-card` to a new inner `div.swipe-content.bg-surface-light.pa-3` that wraps today's two content rows; the card keeps `position: relative` (`VCard.css` sets `overflow: hidden`, checked).
- Before it, a sibling `div.swipe-backdrop.bg-primary`, rendered only with `v-if="offset > 0"` (no second "Done" text in the row at rest, for find-in-page and existing text assertions), with `aria-hidden="true"`: absolutely positioned (`inset: 0`), flex, left-aligned padding, `UI_ICONS.done` icon and `t("today.done")`. It is decorative; the Done button remains the accessible control.
- The content gets `:style="{ transform: `translateX(${offset}px)` }"` and the class `dragging` while a finger is down.
- Scoped CSS: `.swipe-content { position: relative; touch-action: pan-y; transition: transform 0.2s ease; }`, `.swipe-content.dragging { transition: none; }`, and `@media (prefers-reduced-motion: reduce) { .swipe-content { transition: none; } }` (scope constraint).
- Bind `v-touch="SWIPE"` and `@touchcancel="reset"` on the content div (`v-touch` listens to no `touchcancel`); the commit width is read from that element through a template ref (Step 4).

### Step 4. Swipe logic in PlanRow (R3, R4, R5)

Axis lock after a 10 px slop (the same distance `v-touch-hold` uses before it cancels); only a horizontal, rightward drag moves the row. `SWIPE` is one constant object (see Context). The listener is not passive so a horizontal drag can stop the page from scrolling diagonally.

```js
const SLOP = 10; // px before the drag picks an axis
const COMMIT = 0.4; // share of the row width that records Done (R3)
const offset = ref(0);
const dragging = ref(false);
let drag = null; // { x, y, axis: null | "x" | "y" } while a finger is down

function reset() {
  drag = null;
  dragging.value = false;
  offset.value = 0; // back in place, animated unless reduced motion (R4)
}

const SWIPE = {
  options: { passive: false },
  start({ touchstartX, touchstartY }) {
    reset(); // no state left from a press that never ended
    if (props.pending || menuOpen.value) return; // R5; an open menu owns the press
    drag = { x: touchstartX, y: touchstartY, axis: null };
    dragging.value = true;
  },
  move({ originalEvent, touchmoveX, touchmoveY }) {
    if (!drag || menuOpen.value) return;
    const dx = touchmoveX - drag.x;
    const dy = touchmoveY - drag.y;
    if (!drag.axis && Math.max(Math.abs(dx), Math.abs(dy)) > SLOP) {
      drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"; // R4: mostly vertical scrolls
    }
    if (drag.axis !== "x") return;
    if (originalEvent.cancelable) originalEvent.preventDefault();
    offset.value = Math.max(0, dx); // R4: no leftward travel
  },
  end({ touchendX }) {
    const width = content.value?.clientWidth ?? 0;
    const swiped =
      drag?.axis === "x" && !menuOpen.value && !props.pending &&
      width > 0 && touchendX - drag.x >= COMMIT * width;
    reset();
    if (swiped) emit("done");
  },
};
```

- `content` is `useTemplateRef("content")` (Vue 3.5.47 installed) on the content div. A zero width never commits.

### Step 5. Check

- Run test and lint; check PlanRow stays under about 200 lines (VUE-1).

## Interfaces and data

- UI only. `ChoreRow` and `PlanRow` keep their props and events; `PlanRow` emits `done` from the swipe as from the button.
- Screens: Room page chore rows (long-press → Edit, Delete, History); Today plan rows (long-press → Partial, Skipped, Postponed, Yesterday; swipe right → Done).
- No data model, configuration, i18n key or dependency change.

## Tests

Touch events are built in a small helper in each spec: `new Event(type, { bubbles: true, cancelable: true })` with `touches` and `changedTouches` set through `Object.defineProperty` to `[{ clientX, clientY }]` (jsdom has no `Touch` constructor). Holds call `vi.useFakeTimers()` before dispatching `touchstart` on the card, then `vi.advanceTimersByTime(500)` and `await nextTick()` before reading the menu. Rows mount with `attachTo: document.body`; an open menu is read from `document.body` (as `TodayView.spec.js`); `afterEach` calls `vi.useRealTimers()`, unmounts and clears `document.body` (TEST-4). Swipe events are dispatched on the content div (`.swipe-content`), where `v-touch` listens; `PlanRow.spec.js` sets its `clientWidth` to 300 with `Object.defineProperty`.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `ChoreRow.spec.js` | "a 500 ms touch hold on a chore row opens its menu with Edit, Delete and History" | R1 | new |
| T2 | `PlanRow.spec.js` | "a 500 ms touch hold on a plan row opens its menu with the four other states" | R2 | new |
| T3 | `PlanRow.spec.js` | "a rightward swipe past 40% of the row emits done once and puts the row back" (start 10, move 140, end 140 on a 300 px row; `done` emitted once, transform `translateX(0px)`) | R3 | new |
| T4 | `PlanRow.spec.js` | "a short, a leftward and a mostly vertical swipe emit nothing" (end at +100, at −150, and +30 x / +120 y; no `done`; a leftward move never shifts the row) | R4 | new |
| T5 | `PlanRow.spec.js` | "a pending row ignores a swipe and a hold" (swipe as T3 and a 500 ms hold; no `done`, no menu) | R5 | new |
| — | `TodayView.spec.js`, `RoomView.spec.js`, `ChoresView.spec.js`, `ChoreRow.spec.js` | Done button, menus and Undo unchanged | — | existing, unchanged |

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint` (reports nothing); `npm --prefix web run build`.

Manual check (task-testing), Chrome DevTools device mode (touch) at 360 px and, if available, a real phone: hold a Room chore row and a Today row → menu opens, no text selection or callout; swipe a Today row right past ~40% → Done and the Undo snackbar; short, leftward and vertical swipes → nothing, page scrolls; with "Emulate CSS prefers-reduced-motion: reduce" the row snaps back; desktop mouse drag and long click do nothing.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

## Size

- Production code: about 90 changed lines in 2 files (PlanRow about 75, ChoreRow about 10); new runtime dependencies: none
- Increment budget: fits

## Risks

- A tap or scroll on a plan row is mistaken for a swipe: the 10 px axis lock, the rightward-only travel and the 40% threshold; tested by T4.
- Hold and swipe on the same press: the hold cancels itself after 10 px of movement, and the swipe ignores a press once the menu is open.
- Non-passive `touchmove` on plan rows can delay scrolling while JS runs: the handler is a few arithmetic operations; vertical drags return before `preventDefault`.
- `touchcancel` is not delivered to `v-touch` callbacks: a native `@touchcancel="reset"` puts the row back (Step 3).
- A slow press on Done would open the menu instead of recording Done: `@touchstart.stop` on the Done button (Step 2); a swipe starting on that button does not move the row.
- jsdom does not lay out or fire real touch sequences: behaviour on devices is covered by the manual check above.
