---
task: room-chores-filters
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Filter chores on the Room page

## Summary

`RoomChores.vue` gets the All chores filters (assignee select, due chips) below the sort builder. It reuses `choreFilters.js` and `ChoreFilters.vue`, which gains a `hideRoom` prop. The filters live in the URL query beside `sort`. The list is the room's chores, filtered, then sorted. When nothing matches, an empty state with a Clear filters button is shown. Web only, no new text, no dependency.

## Context

- `web/src/choreFilters.js`: `parseFilters`, `withFilters`, `filterChores` (AND across filters, OR among due states). `withFilters` drops `room` from the query, so the Room page must put it back (R4).
- `web/src/views/ChoresView.vue`: the pattern to copy: `filters` computed over `route.query`, `setFilters` with `router.replace`, empty state with `filters-clear`, texts `pages.chores.filter.noMatch` and `.clear`.
- `web/src/components/RoomChores.vue` (128 lines): the sorted list, builder, delete focus (`shown`, `deletedIndex`). The builder and list sit under `v-if="shown.length"`, which would hide the filters once they match nothing.
- `web/src/views/__tests__/RoomView.spec.js`: sort tests (`SORTABLE`, `mountView(id, query)`, `wrapper.router`). `ChoresView.spec.js` covers the unchanged All chores filters.
- Standards: JS-8 (new object on every change, already how `ChoreFilters` emits), VUE-1 (component under about 200 lines), VUE-6 (44 px targets, already in `ChoreFilters`).
- Texts: all reused (`pages.chores.filter.*`); the assignee "No longer available" comes from `ChoreFilters.withCurrent`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/components/ChoreFilters.vue` | modify | prop `hideRoom` hides the room select (R2) |
| 2 | `web/src/components/RoomChores.vue` | modify | filters, empty state, URL, focus order (R1, R3 to R8) |
| 3 | `web/src/views/__tests__/RoomView.spec.js` | modify | new tests T1 to T4 |

## Steps

### Step 1. `ChoreFilters.vue`

Add `const props = defineProps({ hideRoom: { type: Boolean, default: false } })` and `v-if="!hideRoom"` on the room `v-select`. The wrapper `div` stays (it holds the assignee select). Update the header comment. `roomItems` stays a computed; it is not evaluated when the select is not rendered.

### Step 2. `RoomChores.vue`: state

```js
import ChoreFilters from "@/components/ChoreFilters.vue";
import { filterChores, parseFilters, withFilters } from "@/choreFilters.js";

// `room` is fixed by the page: a `room` in the URL is neither read nor changed.
const filters = computed(() => ({ ...parseFilters(route.query), room: null }));
const inRoom = computed(() => chores.byRoom(props.room.id));
const shown = computed(() =>
  sortChores(filterChores(inRoom.value, filters.value), criteria.value, locale.value),
);

function setFilters(next) {
  const query = withFilters(route.query, { ...next, room: null });
  if (route.query.room !== undefined) {
    query.room = route.query.room; // withFilters drops it
  }
  router.replace({ query });
}
const clearFilters = () => setFilters({ assignee: null, due: [] });
```

`withFilters` keeps `sort` and other keys, so Clear filters keeps `sort` (R6). `router.replace` adds no history entry (R4).

### Step 3. `RoomChores.vue`: template

Change the outer condition from `v-if="shown.length"` to `v-if="inRoom.length"` (R1: the controls follow the room's chores, not the filtered list). Inside, in this order:

1. `ChoreSortBuilder` (unchanged).
2. `<ChoreFilters hide-room :model-value="filters" @update:model-value="setFilters" />`.
3. `<template v-if="shown.length === 0">`: `<p data-testid="room-filters-empty">{{ t("pages.chores.filter.noMatch") }}</p>` and a `v-btn` (`min-height="44"`, `data-testid="filters-clear"`, `@click="clearFilters"`) with `t("pages.chores.filter.clear")`. Do not use `BaseState`: `rooms.noChores` is a plain `<p>` here, keep the page's style.
4. `<ul v-else class="plain-list">` with the existing rows.

The `<p v-else>` for no chores and the always-mounted dialogs stay as they are. The delete focus code already reads `shown`, so it follows the filtered and sorted order (R7); one caveat: after deleting the last matching row under a filter, `list` is empty and the focus goes to Add chore, as specified.

The component grows by about 25 lines, to about 155 (VUE-1 holds). Update the header comment to mention the filters.

## Interfaces and data

- UI: the Room page chores section shows the assignee select and due chips; query keys `assignee`, `due` beside `sort`; `room` is untouched.
- `ChoreFilters` prop `hideRoom` (Boolean, default false).
- No API, data model, configuration or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `RoomView.spec.js` | A room with chores shows `filter-assignee` and the due chips, no `filter-room`; a room without chores shows none | R1, R2 | new |
| T2 | `RoomView.spec.js` | `?assignee=pool&due=overdue&sort=-minutes` lists only this room's overdue pool chores in sort order; `?room=x` is ignored and kept in the URL after a filter click | R3, R4 | new |
| T3 | `RoomView.spec.js` | A due chip click calls `router.replace` and keeps `sort` and other keys; `?due=bogus&assignee=gone` shows the due filter off and "No longer available" with the empty state | R4, R5 | new |
| T4 | `RoomView.spec.js` | A filter matching nothing shows the empty state; Clear filters shows all room chores and keeps `sort`; delete under a filter focuses the next shown row's ⋮ | R6, R7 | new |
| T5 | `ChoresView.spec.js` | All chores still shows `filter-room` and filters as before | R2 | existing |
| T6 | `RoomView.spec.js` | Existing sort, add, edit and delete tests | R7 | existing |

R8 needs no test of its own: the texts are the reused locale keys, which the `en`/`ro` key-parity tests already cover (`i18n/__tests__/locales.spec.js`); T1 and T3 read the English texts.

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`. Manual check in the test phase: Room page at 360 px, chips and select reachable, reload keeps filters.

## Placeholders and tech debt

None.

## Size

- Production code: about 35 changed lines in 2 files (`ChoreFilters.vue` 3, `RoomChores.vue` 30); new runtime dependencies: none
- Increment budget: fits

## Risks

- `withFilters` drops `room`: restored explicitly in `setFilters`; T2 covers it.
- The `v-if` moves from `shown` to `inRoom`: otherwise a filter matching nothing would hide the controls and trap the user; T4 covers it.
- Assignee options come from the loaded chores store, so a first paint before load shows "No longer available" for a valid assignee: the Room page is only rendered after the chores load, as for `byRoom`, so no change is needed; T3 uses a loaded store.
