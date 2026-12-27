---
task: room-chores-sort
artifact: scope
version: 1
status: confirmed
branch: room-chores-sort
roadmap_item: room-chores-sort
---

# Scope: Sort chores on the Room page

## Goal

A member can order the chores of one room by several criteria (due date, importance, minutes), as on the All chores page, and the order survives a reload.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The Room page's chores section shows the sort builder above the list when the room has chores | Given a room with two or more chores, when the page loads, then `ChoreSortBuilder` is shown with "1. Due ↑"; with no chores it is not shown |
| R2 | The list is ordered by `sortChores` over the room's chores with the criteria in the URL query `sort` | Given `?sort=-minutes`, when the page loads, then the rows run from the most to the fewest minutes |
| R3 | Without a valid `sort` the default is due ascending, as the API order today | Given no `sort` or only invalid keys, when the page loads, then the rows are in due order, never-due last |
| R4 | A builder change writes `sort` with `router.replace`, keeping the other query keys, and adds no history entry | Given a click on the Minutes toggle, when the query changes, then `route.query.sort` is updated and the history length is unchanged |
| R5 | The builder on this page offers no `room` criterion; `room` in the URL is ignored | Given `?sort=room,-importance`, when the page loads, then the builder shows only "1. Importance ↓" and "Add criterion" lists no Room |
| R6 | A chore added, edited or deleted keeps the active sort; the focus and the delete flow keep working | Given `?sort=-minutes`, when a chore is added with more minutes, then it appears first, and after a delete the focus goes to the neighbour row in the shown order |

## Out of scope

- Filters on the Room page (a follow-up if wanted); no API change; no change to the All chores page's behavior.
- Saving the sort in the profile (the URL is the only copy, D119).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Reuse `sortChores`, `parseSort`, `formatSort` and `ChoreSortBuilder` (new `exclude` prop) | no new dependency, one tested sort | the builder gains one prop | chosen |
| URL query `sort`, as D119 | survives reload and sharing, no storage | the query has to be read in `RoomChores` | chosen |
| Component state only | simpler | lost on reload | rejected (user's choice) |
| `v-data-table` with multi-sort | built in | a table on a phone (D120) | rejected |

Sources:

- `web/src/choreSort.js`, `web/src/components/ChoreSortBuilder.vue`, `web/src/views/ChoresView.vue` (chores-multi-sort, D118–D120)

## Constraints and assumptions

- No new dependency; Vue 3, Vuetify and vue-i18n as in the repo; new texts, if any, in Romanian and English.
- `RoomChores.vue` must stay under VUE-1; the sort state is a computed over `route.query`, no watcher.
- The key set stays `SORT_KEYS`; the hidden key is the builder's `exclude` prop, and `parseSort` ignores `room` for this page through the caller.
- `focusAfterDelete` and `deletedIndex` use the shown (sorted) list, not `chores.byRoom()` order.

## Impact

- Code areas touched: `web/src/components/RoomChores.vue`, `web/src/components/ChoreSortBuilder.vue`, `web/src/choreSort.js` (only if the `room` drop needs a helper), their tests, locale files if a text is added.
- Blast radius: low; web only, the All chores page keeps the builder's default.
- Increment budget: fits (well under 300 production lines, 3–4 files, no dependency).

## Split and placeholders

Not needed.

## Follow-ups

- room-chores-filters: the filters of the All chores page on the Room page, only if wanted.

## Open questions

- None
