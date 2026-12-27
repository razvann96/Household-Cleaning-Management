---
task: room-chores-sort
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Sort chores on the Room page

## Summary

`RoomChores.vue` reads the criteria from the URL query `sort`, orders the room's chores with `sortChores` and shows `ChoreSortBuilder` above the list. The room is fixed on this page, so `room` is not a valid key here: `parseSort` gets an optional key list, the builder an `exclude` prop. The delete focus logic switches to the shown (sorted) list. No API, store or dependency change.

## Context

- `web/src/views/ChoresView.vue`: the pattern to copy: `computed(() => parseSort(route.query.sort))`, `router.replace({ query: { ...route.query, sort } })` (D119).
- `web/src/choreSort.js`: `parseSort` filters on `SORT_KEYS` and falls back to `DEFAULT_SORT`; `sortChores(chores, criteria, locale)`.
- `web/src/components/ChoreSortBuilder.vue`: `free` lists the keys for "Add criterion"; texts exist under `pages.chores.sort.*`, so no new text.
- `web/src/stores/chores.js`: `byRoom` keeps the API order (due, never-due last) = the default sort, so the default needs no special case.
- `RoomChores.vue` is 106 lines; VUE-1 (about 200) holds after the change.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/choreSort.js` | modify | `parseSort(value, keys = SORT_KEYS)`: only `keys` are valid; an empty result gives the default |
| 2 | `web/src/components/ChoreSortBuilder.vue` | modify | prop `exclude` (array of keys, default `[]`): `free` omits them |
| 3 | `web/src/components/RoomChores.vue` | modify | sort state, builder, sorted list, focus on the shown list |
| 4 | `web/src/__tests__/choreSort.spec.js` | modify | test of the `keys` parameter |
| 5 | `web/src/views/__tests__/RoomView.spec.js` | modify | Room page tests |

## Steps

### Step 1. `parseSort` with a key list

Add the second parameter and replace `SORT_KEYS.includes(key)` with `keys.includes(key)`. Callers with one argument behave as before (the All chores page).

```js
export function parseSort(value, keys = SORT_KEYS) {
  // ...
    if (keys.includes(key) && !criteria.some((c) => c.key === key)) {
```

### Step 2. Builder prop

```js
const props = defineProps({ exclude: { type: Array, default: () => [] } });
const free = computed(() =>
  SORT_KEYS.filter(
    (key) =>
      !props.exclude.includes(key) && !criteria.value.some((c) => c.key === key),
  ),
);
```

### Step 3. `RoomChores.vue`

- Imports: `computed` from vue, `useRoute`, `ChoreSortBuilder`, `formatSort, parseSort, sortChores`; `locale` from `useI18n()`.
- Module-level `const ROOM_SORT_KEYS = ["due", "importance", "minutes"]` and `const HIDDEN_KEYS = ["room"]`.
- State, a computed over the URL, no watcher:

```js
const route = useRoute();
const criteria = computed(() => parseSort(route.query.sort, ROOM_SORT_KEYS));
const shown = computed(() =>
  sortChores(chores.byRoom(props.room.id), criteria.value, locale.value),
);
// replace, not push: a sort change adds no history entry (D119).
function setCriteria(next) {
  router.replace({ query: { ...route.query, sort: formatSort(next) } });
}
```

- Template: the `v-if` and `v-for` use `shown`; the builder goes inside the `v-if` branch, above the `<ul>` (`<ChoreSortBuilder :model-value="criteria" :exclude="HIDDEN_KEYS" @update:model-value="setCriteria" />`), so it is not shown without chores. Wrap the builder and `<ul>` in a `<template v-if="shown.length">`; keep the `<p v-else>`.
- `openDelete` and `focusAfterDelete`: use `shown.value` instead of `chores.byRoom(props.room.id)` (after a delete the computed has already dropped the chore; `await nextTick()` stays).
- Update the component comment: the section also holds the sort.

## Interfaces and data

UI only: the Room page gets the URL query `sort` (`?sort=-minutes,due`), same format as `/chores`. No data model, endpoint or configuration change; no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `choreSort.spec.js` | `parseSort("room,-minutes", ["due","importance","minutes"])` gives only minutes desc; `parseSort("room", keys)` gives the default | R3, R5 | new |
| T2 | `RoomView.spec.js` | two chores, no query: builder shows "1. Due ↑", rows in due order; a room with one chore-less state shows no builder | R1, R3 | new |
| T3 | `RoomView.spec.js` | `?sort=-minutes`: rows from most to fewest minutes; click on the Minutes toggle: `route.query.sort` changes, other query keys stay, history length unchanged | R2, R4 | new |
| T4 | `RoomView.spec.js` | `?sort=room,-importance`: builder shows only "1. Importance ↓"; the Add menu lists no Room | R5 | new |
| T5 | `RoomView.spec.js` | with `?sort=-minutes`, a chore added with more minutes is first; after a delete the focus goes to the neighbour in the shown order | R6 | new |
| T6 | `RoomView.spec.js`, `choreSort.spec.js`, `ChoresView.spec.js` | all existing tests, including the delete focus and the All chores page | R6 | existing |

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`.

## Placeholders and tech debt

None.

## Size

- Production code: about 35 changed lines in 3 files; new runtime dependencies: none
- Increment budget: fits

## Risks

- The existing focus tests assume `byRoom` order: the default sort equals it, so they should pass; T6 confirms.
- A chore without `nextDueAt` ties by title in `sortChores`, while `byRoom` keeps the API order for ties: the default order may differ in ties only; accepted (the same on the All chores page).
- `router.replace` on the Room route keeps `params`: pass only `query`, as `ChoresView` does.
