---
task: history-filters-ui
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: history-filters-ui
roadmap_item: history-filters-ui
---

# Scope: History filters in the web app

## Goal

A member can narrow the History page to one room, one person or one chore, keep that filter in the URL, and open a chore's history from its row on the Room page. Closes TD-history-infinite-scroll-1.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A room select on History filters the list by `roomId` | Given History, when the user picks a room, then the URL becomes `?roomId=<id>` and the list reloads from page 1 with only that room's completions |
| R2 | A person select on History filters the list by `uid` | Given History, when the user picks a member, then the URL becomes `?uid=<uid>` and only that member's completions are listed |
| R3 | One filter at a time (D116) | Given `?roomId=<id>`, when the user picks a person, then the room select clears and the URL holds only `uid` (likewise for any pair, the chore filter included) |
| R4 | The filter lives in the URL query, written with `router.replace` | Given a filtered History, when the page reloads or the URL is opened in a new tab, then the same filter is selected and applied; Back leaves History instead of undoing the filter |
| R5 | Infinite scroll keeps the filter | Given a filter with more than one page, when the user scrolls to the end, then every later page request carries the same filter and only matching rows appear |
| R6 | A "History" item in the Room page's chore ⋮ menu opens `/history?choreId=<id>` | Given a chore row on the Room page, when the user picks History from its menu, then History opens with only that chore's completions |
| R7 | A clearable chip shows the chore filter | Given `?choreId=<id>`, then a chip names the chore; when the user closes it, then the URL loses `choreId` and the whole feed is listed |
| R8 | Clearing a select removes its filter | Given a room or person filter, when the user clears the select, then the URL has no filter and the whole feed is listed |
| R9 | An empty filtered result says so | Given a filter with no completions, then the page shows a filtered-empty message (not the household's "no history yet") |
| R10 | Romanian and English texts | Given either language, then the selects' labels, the chip, the menu item and the messages are translated |

## Out of scope

- Combined filters (room and person together): API and index work (D116).
- A History link on the All chores page (it has no row menu).
- Deleted rooms and former members in the selects (their IDs in an old URL still filter).
- Date-range filters; changes to the API.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Vuetify `v-select` (clearable) and `v-chip` (closable), filter read from `route.query` | already in the project, accessible, no dependency | none | chosen |
| A query-sync library (`vue-router-query-sync`, `@chronicstone/vue-route-query`) | less glue code | a runtime dependency for one page | rejected |
| `router.push` for each filter change | Back undoes a filter | filter changes pile up in history | rejected (user's choice) |
| Combinable filters | richer search | API validation, more composite indexes, over budget | rejected (user's choice) |

Sources:

- https://github.com/Ivan-Chikachev/vue-router-query-sync
- https://github.com/ChronicStone/vue-route-query
- https://coreui.io/answers/how-to-use-query-params-in-vue/
- https://nuxtseo.com/learn-seo/vue/routes-and-rendering/query-parameters
- https://www.mintlify.com/vuetifyjs/vuetify/components/select
- https://www.mintlify.com/vuetifyjs/vuetify/components/chip

## Constraints and assumptions

- Vue 3.5, Vue Router 5, Vuetify 4, Pinia 4, vue-i18n 11 (`web/package.json`).
- The API already filters: `GET .../completions?roomId|choreId|uid=` (one at a time, 400 for a bad query, history-infinite-scroll R10–R11, D116); no API change.
- Room options come from the rooms store, person options from the members store; if either fails to load, its select is empty and the list still works.
- The chip's chore name comes from data the web app already reads (the household's chores or a listed completion's copy); planning picks the source, with a generic label when the chore is gone.
- A malformed ID in the URL gets the API's 400 and the page's existing load error with Retry; clearing the filter recovers.

## Impact

- Code areas touched: `web/src/views/HistoryView.vue`, `web/src/stores/history.js`, a new filter component, `web/src/components/ChoreRow.vue` (and the Room page wiring), history i18n files, their unit tests.
- Blast radius: low; web only, one page plus one menu item.
- Increment budget: fits (estimated 150–250 production lines, about 6–8 files).

## Split and placeholders

Not needed.

## Follow-ups

- history-combined-filters: room and person together (API, indexes), only if wanted.
- chores-history-link: a History link on the All chores page.

## Open questions

- None
