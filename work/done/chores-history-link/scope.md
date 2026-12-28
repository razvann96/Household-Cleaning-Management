---
task: chores-history-link
artifact: scope
version: 1
status: confirmed
branch: chores-history-link
roadmap_item: chores-history-link
---

# Scope: History link on the All chores page

## Goal

From the All chores page a member can open the completion history of one chore with one tap, as they can already from the Room page's ⋮ menu.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Each row of All chores (`overview` mode of `ChoreRow`) shows a History link beside the room link. | Given the All chores page with chores, when it renders, then every row has a `chore-history-link` link. |
| R2 | The link opens `/history?choreId=<id>`, the filter of history-filters-ui (D211). | Given a row for chore `c1`, when its History link is followed, then the route is `history` with query `choreId=c1`. |
| R3 | The link is a real link (`RouterLink`), a 44 px target, with a visible text label in RO and EN and an icon (`UI_ICONS.history`). | Given each language, when the row renders, then the link text is "History" / "Istoric" and its height is at least 44 px (`min-height: 44px`). |
| R4 | The Room page row is unchanged: it keeps its ⋮ menu History item and shows no extra link. | Given a non-overview row, when it renders, then there is no `chore-history-link` and the menu item still emits `history`. |

## Out of scope

- Any API change (the `choreId` filter exists, item 34).
- Changing History, its filters or the Room page menu.
- A row menu on All chores (editing stays on the Room page).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| A text link with icon in the row's detail line, next to the room link | Same pattern as the room link (VUE-6), visible, no new menu | One more item on a narrow row | chosen |
| A ⋮ menu on All chores | Same as Room page | Adds a menu for one item; the page deliberately has none | rejected |
| Make the chore title the link | No extra item | Title is not a recognizable "History" affordance; hurts clarity | rejected |

Sources:

- In-repo: `web/src/components/ChoreRow.vue` (room link), `RoomChores.vue` (`openHistory`), roadmap items 34 and 65.

## Constraints and assumptions

- Vue 3, Vuetify 4, vue-i18n, existing `nav.history` message reused; no new dependency.
- The row is mounted without a router in `ChoreRow.spec.js`, so `RouterLink` stays imported in the component.

## Impact

- Code areas touched: `web/src/components/ChoreRow.vue`, its spec, `ChoresView` spec.
- Blast radius: low, overview mode only.
- Increment budget: fits (well under 300 lines, 2–3 files, no dependency).

## Follow-ups

- None.

## Open questions

- None
