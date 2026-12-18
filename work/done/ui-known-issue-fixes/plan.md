---
task: ui-known-issue-fixes
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: UI known-issue fixes (away day, Rooms highlight, focus after delete)

## Summary

Three small, independent web fixes. R1–R3: `checkRange` accepts one picked date (`endsOf` already turns it into `from` = `to`), and the Away field gets a persistent hint. R4: `/rooms` and `/rooms/:roomId` become children of one parent route, so Vue Router's `isActive` (which Vuetify uses for the colour and `aria-current`) marks Rooms on a Room page. R5–R6: the delete dialog emits `deleted` on success; `RoomChores` then focuses the next row's ⋮, else the previous one, else Add chore.

## Context

- `web/src/awayPeriod.js`: `checkRange` refuses `dates.length < 2`; Vuetify's range model holds one Date after one click (KI-vacation-mode-ui-2). `endsOf`/`rangeBody` already handle a single Date (`days[0]` = `days.at(-1)`).
- `AwayPeriodSettings.vue`: `v-date-input multiple="range"` with `error-messages`; Vuetify shows a hint when no error is shown.
- `AppNavigation.vue`: items use `:to`; Vuetify's `useLink` (`vuetify/lib/composables/router.js`) sets colour and `aria-current="page"` from `link.isActive` (no `exact`). `/rooms` and `/rooms/:roomId` are sibling records, so `isActive` is false on a Room page.
- Vue Router 5 `useLink` (`activeRecordIndex`): a link to an empty-path child counts as active when the current route is under the same parent. A parent record without a component renders its child in the root `RouterView`.
- `router/index.js`: `authGuard` reads `to.meta`, which merges the parent's meta; no code reads `routes` as a flat list (only `createRouter` in tests).
- `ChoreDeleteDialog.vue`: opened by `v-model` with no activator, so `VDialog`'s close watch (`activatorEl?.focus()`) and `VOverlay`'s `returnFocusToActivator` do nothing for it; the ⋮ gets focus back only from its own `VMenu` (when the menu item closes the menu), which is today's Cancel behaviour (R6). On success the row and its ⋮ leave, so focus falls to `<body>` (KI-chore-delete-ui-1). `chores.remove` resolves on 404 too.
- Vuetify focus trap (`composables/focusTrap.js`, `captureOnFocus`): a focus outside an open dialog is pulled back after one animation frame, but only while `isActive` is still true; so the neighbour may be focused only once the dialog's model is false.
- `ChoreRow.vue`: the ⋮ `v-btn` gets `v-bind="menu"`, which carries the menu's own `ref: activatorRef`; a second `ref` on it would clash. `VMenu` forwards `VOverlay`'s exposed `activatorEl` (set from that ref on mount), the handle `VDialog` itself uses.
- `RoomChores.vue`: renders `chores.byRoom(room.id)` (store order) as `ChoreRow`s; `toDelete` keeps the chore.
- Tests: `awayPeriod.spec.js`, `AwayPeriodSettings.spec.js` (`pick(wrapper, from, to)`), `App.spec.js` (aria-current `it.each` on `/rooms`, `/chores`), `RoomView.spec.js` (delete describe, `attachTo: document.body`, so `document.activeElement` works).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/awayPeriod.js` | modify | one picked date passes `checkRange` (R1, R2) |
| 2 | `web/src/components/AwayPeriodSettings.vue` | modify | persistent hint on the field (R3) |
| 3 | `web/src/i18n/locales/away/ro.json`, `en.json` | modify | `away.settings.rangeHint` (R3) |
| 4 | `web/src/router/index.js` | modify | nest the two Rooms routes (R4) |
| 5 | `web/src/components/ChoreDeleteDialog.vue` | modify | emit `deleted` after a successful delete (R5, R6) |
| 6 | `web/src/components/ChoreRow.vue` | modify | expose `focusMenu()` (R5) |
| 7 | `web/src/components/RoomChores.vue` | modify | move the focus after `deleted` (R5) |

`AppNavigation.vue` needs no change (the scope listed it as a candidate).

## Steps

### Step 1. One-day away period (R1, R2)

In `checkRange`, refuse only an empty model: `if (!Array.isArray(dates) || dates.length === 0)`. Update the comment above `endsOf`: one Date (one click) gives `from` = `to`. `rangeBody` is unchanged.

### Step 2. Hint (R3)

On the `v-date-input` add `:hint="t('away.settings.rangeHint')"` and `persistent-hint` (the error, when present, replaces it). Add under `away.settings`:

- ro: `"rangeHint": "Un clic alege o singură zi; două clicuri aleg prima și ultima zi."`
- en: `"rangeHint": "One click picks a single day; two clicks pick the first and the last day."`

### Step 3. Nested Rooms routes (R4)

Replace the two records with one parent; names, paths and lazy components stay, so every `{ name: "room" }` / `{ name: "rooms" }` push keeps working (VUE-4: the one guard still reads `to.meta.requiresAuth`, merged from the parent).

```js
{
  // One parent, so the Rooms link is active on a Room page too (KI-rooms-chores-views-1).
  path: "/rooms",
  meta: { requiresAuth: true },
  children: [
    { path: "", name: "rooms", component: () => import("../views/RoomsView.vue") },
    { path: ":roomId", name: "room", component: () => import("../views/RoomView.vue") },
  ],
},
```

Only Rooms is marked: `/`, `/chores` etc. stay separate records, so their links stay inactive on `/rooms/:roomId`.

### Step 4. Dialog event (R5, R6)

`ChoreDeleteDialog`: `defineEmits(["update:modelValue", "deleted"])`; in `confirm()`, after `await chores.remove(...)` succeeds: `close(); emit("deleted");`, in that order: the parent sets `deleteOpen` to false first, so by the time the handler's `nextTick` resolves the dialog is inactive and its focus trap no longer pulls the focus back. Cancel and the catch branch emit nothing, so R6 keeps today's behaviour. No `@after-leave`: it does not fire in jsdom, and the trap only checks `isActive`, so waiting for the leave transition is not needed.

### Step 5. Row focus handle (R5)

`ChoreRow`: `const menu = ref(null)`; `ref="menu"` on the `v-menu` (not on the ⋮ button, whose `ref` belongs to the menu's activator); `defineExpose({ focusMenu: () => menu.value?.activatorEl?.focus() })`. The All chores page (`overview`) renders no menu, and `RoomChores` is the only caller.

### Step 6. Focus after delete (R5)

`RoomChores`: keep row instances in a plain `Map` by chore id with a function ref (a `v-for` ref array does not keep the source order); remember the index at `openDelete`; on `deleted`, after the row has left the DOM, focus the neighbour.

```js
const rows = new Map(); // chore id -> ChoreRow instance
const setRow = (id, row) => (row ? rows.set(id, row) : rows.delete(id));
const addButton = ref(null);
let deletedIndex = -1;

function openDelete(chore) {
  deletedIndex = chores.byRoom(props.room.id).findIndex((c) => c.id === chore.id);
  toDelete.value = chore;
  deleteOpen.value = true;
}

// The ⋮ that opened the dialog left with its row (KI-chore-delete-ui-1): next, else previous, else Add chore.
async function focusAfterDelete() {
  await nextTick();
  const list = chores.byRoom(props.room.id);
  const next = list[deletedIndex] ?? list[deletedIndex - 1];
  if (next && rows.has(next.id)) rows.get(next.id).focusMenu();
  else addButton.value?.$el.focus();
}
```

Template: `:ref="(row) => setRow(chore.id, row)"` on `ChoreRow`, `ref="addButton"` on Add chore, `@deleted="focusAfterDelete"` on `ChoreDeleteDialog`. `defineProps` gets a `props` binding; import `nextTick`. Use braces in the `if`/`else` per the lint config.

## Interfaces and data

- UI: Away field hint (ro/en); Rooms nav item current on `/rooms/:roomId`; focus after a chore delete.
- `ChoreDeleteDialog` emits `deleted` (no payload); `ChoreRow` exposes `focusMenu()`.
- Routes: same names and paths, `/rooms` becomes a component-less parent. No API, data or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/awayPeriod.spec.js` | `checkRange([D])` is null and `rangeBody([D])` is `{ from: D, to: D }`; `checkRange([])` is `incomplete` (replaces today's one-date `incomplete` line) | R1, R2 | existing, changed |
| T2 | `web/src/components/__tests__/AwayPeriodSettings.spec.js` | one picked day, Save: one `PATCH /me` with `away: { from: D, to: D }` and "Saved." | R1 | new |
| T3 | same | empty field, Save: no request, `incomplete` text in the field | R2 | new |
| T4 | same | the hint text shows in en and in ro | R3 | new |
| T5 | `web/src/__tests__/App.spec.js` | add `["/rooms/a", roNav.nav.rooms]` to the aria-current `it.each` (sidebar); one phone case on `/rooms/a`: only Rooms in `bottom-nav` has `aria-current="page"` | R4 | existing, extended + new |
| T6 | `web/src/views/__tests__/RoomView.spec.js` | three chores: delete the middle one, focus on the next row's ⋮; delete the last, focus on the new last row's ⋮ | R5 | new |
| T7 | same | only chore deleted: focus on `add-chore` | R5 | new |
| T8 | same | the existing Cancel and 500 tests also check `ChoreDeleteDialog` emitted no `deleted` | R6 | existing, extended |

Notes: extend `pick(wrapper, ...days)` to emit `days.map(toDate)`; T6–T7 open the menu of row n through `findAll('[data-testid="chore-actions"]')[n]`, and compare `document.activeElement` with that row's ⋮ element. If T5's `/rooms/a` mount needs room data, reuse the file's `get` mock (a rejected load still renders the navigation).

Commands: test, lint and build from `AGENTS.md`. By hand (task-testing): on 360 px and desktop, open a Room: Rooms is bold and primary; pick one day in Away and save; delete a chore with the keyboard and see the focus ring on the neighbour's ⋮.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

## Size

- Production code: about 45 changed lines in 8 files (7 rows, two locale files); new runtime dependencies: none
- Increment budget: fits

## Risks

- Nesting changes `route.matched` for Rooms pages: nothing reads it (grep); the full test suite covers the guard and every Rooms navigation.
- jsdom has no animation frames for the focus trap, so T6–T7 prove the target, not the timing against the trap; the order is fixed by Step 4 (close, then emit) and checked by hand with the keyboard in a real browser (task-testing).
- A second click on the same day still empties the range (Vuetify, out of scope); the hint tells the member to click once.

## Changes since the previous version

—
