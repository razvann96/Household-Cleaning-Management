---
task: room-chores-filters
artifact: scope
version: 1
status: confirmed
branch: room-chores-filters
roadmap_item: room-chores-filters
---

# Scope: Filter chores on the Room page

## Goal

A member can narrow the chores of one room by assignee and by due state, as on the All chores page, and the filters survive a reload and back/forward like the sort does.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The chores section shows the filters (assignee select, due-state chips) below the sort builder when the room has chores; there is no room select | Given a room with chores, when the page loads, then both controls are shown and no room select exists; with no chores neither is shown |
| R2 | `ChoreFilters` gets a prop that hides the room select; the All chores page is unchanged | Given `hide-room` set, then `filter-room` is absent; given it unset, then it is present as today |
| R3 | The shown list is the room's chores filtered by `filterChores` (AND across filters, OR among due states), then sorted by the current sort | Given Shared pool and Overdue on, then only overdue pool chores of this room are listed, in the chosen sort order |
| R4 | The filters live in the URL query beside `sort` (`assignee`, `due`), changed with `router.replace`, keeping other keys; `room` in the URL is ignored and left untouched | Given filters set and a reload, then the same filters and list return, no history entry was added, and `?room=x` does not filter |
| R5 | Invalid or stale values are never an error: an unknown due state is dropped, a stale assignee shows "No longer available" with an empty list | Given `?due=bogus&assignee=<gone>`, then the due filter is off and the select shows "No longer available" |
| R6 | When no chore matches, an empty state "No chores match the filters" with a Clear filters button that keeps `sort` | Given a filter that matches nothing, when Clear filters is tapped, then all room chores show and `sort` is unchanged |
| R7 | Add, edit and delete keep working under a filter: the delete focus follows the shown (filtered, sorted) order | Given a filter, when a chore is deleted, then the focus goes to the next or previous shown row's ⋮, else Add chore |
| R8 | Romanian and English texts reuse the All chores filter messages; 44 px targets as there | Given the UI in English, then labels and the empty state are English |

## Out of scope

- API changes; changes to the All chores page's behavior; a room filter on this page.
- Saving the filters in the profile (the URL is the only copy, D119, D217).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Reuse `choreFilters.js` and `ChoreFilters.vue` (new `hideRoom` prop) | no new dependency, one tested filter | the component gains one prop | chosen |
| URL query, as D217 | survives reload and sharing | read in `RoomChores` | chosen |
| Copy a second filter component | no change to the shared one | duplicated code | rejected |

Sources:

- `web/src/choreFilters.js`, `web/src/components/ChoreFilters.vue`, `web/src/views/ChoresView.vue` (chores-list-filters, D217, D218), `web/src/components/RoomChores.vue` (room-chores-sort)

## Constraints and assumptions

- No new dependency; new texts only if an existing one does not fit, in both locales.
- `RoomChores.vue` must stay under VUE-1; filters are a computed over `route.query`, no watcher.
- The assignee options come from the loaded chores store, as on All chores (D218); the due chips count all states.

## Impact

- Code areas touched: `web/src/components/RoomChores.vue`, `web/src/components/ChoreFilters.vue`, their tests.
- Blast radius: low; web only.
- Increment budget: fits (well under 300 production lines, 2 files, no dependency).

## Follow-ups

- chores-history-link: a History link on the All chores page (existing).

## Open questions

- None
