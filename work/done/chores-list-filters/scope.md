---
task: chores-list-filters
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: chores-list-filters
roadmap_item: new
---

# Scope: Filters on the All chores page

## Goal

On the All chores page (`/chores`), a member can narrow the sorted list by room, by assignee and by due state, in any combination, and the filters survive a reload and back/forward like the sort does.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A clearable room select lists the rooms of the loaded chores, by name in UI-locale order | Given chores in Kitchen and Bath, when the user picks Kitchen, then only Kitchen chores are listed |
| R2 | A clearable assignee select lists each member by name (the caller marked as You) plus "Shared pool" | Given a pool chore and one assigned to Ana, when the user picks Shared pool, then only the chore with no assignee is listed |
| R3 | Due-state filter chips Overdue, Today, Upcoming and Not scheduled; several can be on at once (OR among them), none on means no due filter | Given Overdue and Today on, then exactly the chores whose `due` is `overdue` or `today` are listed |
| R4 | The filters combine with AND, and the list keeps the current sort | Given room Kitchen, Shared pool and Overdue, then only overdue pool chores in Kitchen are listed, in the chosen sort order |
| R5 | The filters live in the URL query beside `sort` (`room`, `assignee`, `due`), changed with `router.replace` | Given filters set, when the page is reloaded, then the same filters and list come back, and no history entry was added |
| R6 | Invalid or stale URL values are ignored or shown as "No longer available" (as D212), never an error | Given `?due=bogus&room=<deleted id>`, then the due filter is off and the room select shows "No longer available" with an empty list |
| R7 | When no chore matches, an empty state "No chores match the filters" with a Clear filters button that removes only the filters (sort kept) | Given a filter that matches nothing, when the user taps Clear filters, then all chores show and `sort` is unchanged |
| R8 | Romanian (default) and English texts; every control has a 44 px target and an accessible name (VUE-6) | Given the UI in English, then all filter labels and the empty state are English, and each chip and clear icon measures at least 44 px |

## Out of scope

- API changes: the list is filtered in the browser on the already loaded chores (no new request, no index).
- Filters or sort on the Room page (follow-up `room-chores-sort`); filters on History (unchanged, D116).
- Text search by title; saving filters per member.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Client-side filter of the loaded list (pure function, like `choreSort.js`) | No API change, instant, any combination, unit-testable | Scales only to one household's chores (fine: all are loaded already) | chosen |
| The API's `GET .../chores?roomId&due` | Already exists (read-api) | One value each, no assignee, a request per change, the load also reads the household | rejected |
| One filter at a time, as History (D116) | Consistent with History | D116 exists because of Firestore indexes, which do not apply here | rejected (user's choice) |
| Due state as `v-chip-group` with `multiple` and `filter` chips | Several states at once, visible at a glance | More controls than a select | chosen (user's choice) |
| Due state as one clearable `v-select` | Matches the other selects | One state at a time | rejected |

Sources:

- https://vuetifyjs.com/en/components/chip-groups/ (Vuetify 4.3.6 in `web/`)
- https://vuetifyjs.com/en/components/selects/
- https://router.vuejs.org/guide/essentials/navigation.html#Replace-current-location

## Constraints and assumptions

- Each chore from the API carries `room` `{ id, name }`, `assignee` (uid or `null`) and `due` (`overdue` / `today` / `upcoming` / `null`); the chores store already holds `members` (uid → `{ name, role }`).
- Same patterns as `chores-multi-sort` (URL is the only copy, `router.replace`) and `HistoryFilters.vue` (clearable selects, "No longer available", 44 px clear icon).
- Repeated query keys: only the first value counts, as `parseSort` (R8 of chores-multi-sort).

## Impact

- Code areas touched: new `web/src/choreFilters.js` (parse, format, filter), new `web/src/components/ChoreFilters.vue`, `web/src/views/ChoresView.vue`, the two locale files; unit tests for each.
- Blast radius: low — one page, web only, no data or API change.
- Increment budget: fits (about 200 production lines, 5 files, no new dependency).

## Split and placeholders

None.

## Follow-ups

- room-chores-sort: unchanged; could reuse `ChoreFilters.vue` without the room select.

## Open questions

- None
