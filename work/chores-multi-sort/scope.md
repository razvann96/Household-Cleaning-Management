---
task: chores-multi-sort
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: chores-multi-sort
roadmap_item: chores-multi-sort
---

# Scope: All chores page with multi-criteria sort

## Goal

A member opens a new All chores page with every chore of the household and orders it by several criteria at once (due date, importance, room, duration), each ascending or descending, in a priority they choose; the choice survives reload and back through the URL.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A `/chores` page (signed-in only) lists every chore of the current household | Given a household with chores in two rooms, when the user opens `/chores`, then every chore is listed once, each row showing its title, due badge, minutes, importance and room name |
| R2 | The navigation has an All chores item (Romanian and English) | Given any signed-in page, when the user taps the Chores item in the sidebar or bottom navigation, then `/chores` opens and the item is marked active |
| R3 | A pure `sortChores(chores, criteria)` orders by an ordered list of `{ key, desc }`, keys `due`, `importance`, `room`, `minutes` | Given chores tied on the first criterion, when sorted by `[importance desc, minutes asc]`, then the ties are ordered by minutes and the input array is not changed |
| R4 | Missing values sort last in both directions; full ties end by title | Given a never-due chore, when sorted by due ascending or descending, then it is last; given two chores equal on every criterion, then they are in title order (locale compare) |
| R5 | Room sorts by room name, locale-aware | Given rooms "Baie" and "Bucătărie", when sorted by room ascending, then "Baie" chores come first |
| R6 | A criteria builder: add a criterion (each key at most once), flip its direction, remove it; order is priority | Given the default sort, when the user adds Importance and flips it to descending, then the list reorders at once by due date, then importance descending |
| R7 | The sort is stored in the URL query `sort` (e.g. `sort=due,-importance`) | Given `/chores?sort=room,-minutes`, when the page loads, then the builder shows Room ↑, Duration ↓ and the list follows it; a change updates the query (replace, no new history entry) |
| R8 | Default and invalid queries fall back safely | Given no `sort`, or one with only unknown or repeated keys, then the list is sorted by due date ascending (never-due last) and unknown or repeated keys are dropped |
| R9 | Loading, empty and error states as on the other pages | Given a failed chores load, then the error state with the reason (`apiErrors.js`) and Retry shows; given no chores, then an empty message shows |

## Out of scope

- Editing or deleting chores from the All chores page (they stay on the Room page; the room name links there).
- Sorting on the Room page (it keeps due order) and any API change (D28: chores are read whole).
- Filters (room, assignee, due state) and sorting by other fields (effort, assignee, last done).
- Saving the sort in the profile or `localStorage`.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Client-side pure sort over the chores store | No API change, instant reorder, easy unit tests; the list is small and read whole (D28) | Sort not available to other API clients | chosen |
| API `?sort=` parameter | Visible in the API | Validation, a request per change, more code | rejected |
| Custom criteria builder (chips, Vuetify) | Mobile-first, keeps the list rows, explicit priority | Some UI code | chosen |
| `v-data-table` with `multi-sort` and `v-model:sort-by` | Built-in multi-sort by header clicks | A table on mobile, priority hidden, loses the row layout | rejected |
| URL query for the sort | Survives reload, back and sharing | Needs parsing and validation | chosen |
| `localStorage` / not remembered | Simpler | Not shareable / lost on reload | rejected |

Sources:

- https://vuetifyjs.com/en/components/data-tables/basics/ (multi-sort, `sort-by` array)
- https://router.vuejs.org/guide/essentials/navigation.html (`router.replace` with a query)
- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator (locale compare)
- https://tanstack.com/table/latest/docs/framework/vue/guide/sorting (multi-sort model, alternative)

## Constraints and assumptions

- Vue 3.5, Vue Router 5, Pinia 4, Vuetify 4.3 (`web/package.json`); no new dependency.
- The chores store's `load()` already returns every household chore with `due`, `nextDueAt`, `importance` (1–3), `minutes` and `room.name`.
- Ascending due means soonest first; descending importance means most important first.

## Impact

- Code areas touched: `web/src/router/index.js`, `AppNavigation.vue`, a new `ChoresView.vue`, a sort builder component, a pure `choreSort.js`, the locale files; `ChoreRow.vue` possibly reused with its menu hidden.
- Blast radius: low; a new page, the existing pages keep their order.
- Increment budget: fits (about 200 lines in 6–7 files, no dependency).

## Split and placeholders

Not needed.

## Follow-ups

- chores-list-filters: room, assignee and due-state filters on the All chores page.
- room-chores-sort: the same sort builder on the Room page, without the room criterion.

## Open questions

- None
