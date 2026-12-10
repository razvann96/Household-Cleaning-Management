---
task: ui-ux-polish
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: ui-ux-polish
roadmap_item: ui-ux-polish
---

# Scope: Icons and clearer visual states

## Goal

People recognise rooms, appliances and chores at a glance by their icons, see which rooms need attention from the rooms page, and get the built-in Vuetify icons (select arrows, checkboxes) that are missing today. UI only: no new data and no API change.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Vuetify's built-in icons use the `mdi-svg` icon set, globally | Given any page with a `v-select`, when it renders, then its dropdown arrow is drawn as an inline SVG (KI-today-room-checkoff-1 closed). |
| R2 | One icon map gives an `@mdi/js` path for each catalog room type (9), appliance (15) and action (10), with a generic icon for an unknown or missing key | Given a catalog key, the map returns its icon; given a custom or `null` key, it returns the generic icon of that kind. |
| R3 | Room cards and the room page title show the room-type icon; appliance chips show the appliance icon | Given a kitchen with a fridge, when the rooms page and the room page render, then the card, the title and the chip each show the matching icon. |
| R4 | Chore rows and plan rows show the chore's action icon before the title | Given a chore with `action: "vacuum"` and one with `action: null`, when listed, then the first shows the vacuum icon and the second the generic chore icon. |
| R5 | Action buttons show an icon next to their text: Add, Rename, Delete, Edit and Done; the row menu button draws a real ⋮ icon | Given a room page, when it renders, then each of these buttons has an icon and keeps its visible text or `aria-label`. |
| R6 | Each room card shows a need indicator: the number of overdue and due-today chores in the room, as text plus a coloured edge | Given a room with 2 overdue chores and 1 due today, when the rooms page loads its chores, then the card reads “2 overdue · 1 today” (RO/EN) with the overdue colour; a room with none shows no indicator. |
| R7 | The Overdue and Today chips show an icon as well as their colour | Given an overdue chore, when its row renders, then the chip shows the overdue icon and the text. |
| R8 | `BaseState` shows a large icon for its loading, empty and error states | Given each state type, when `BaseState` renders, then it shows that type's icon above the message, with `aria-hidden`. |

## Out of scope

- Gestures (long-press, swipe): follow-up `ui-gestures`.
- New data, API changes, new pages, theme or colour palette changes.
- The navigation icons and the room check-off checkbox (D32, D108) stay as they are. Switching them to `@mdi/js` is optional cleanup, done only if it fits the budget.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `vuetify/iconsets/mdi-svg` (ships with Vuetify 4.3.6) | built-in icons as inline paths; no package; fixes KI-today-room-checkoff-1 | only Vuetify's own aliases | chosen |
| `@mdi/js` 7.4.47 for content icons | named path imports, tree-shaken; same style as `mdi-svg`; has fridge, stove, sofa, bed… | the task's one runtime dependency; reverses D32 | chosen |
| Hand-drawn paths through `svgIcon` | no dependency | about 34 invented paths, checkable only by eye | rejected |
| `lucide-vue-next` + Vuetify `lucide` set | consistent outline style | a second icon style beside `mdi-svg`; component imports, not paths | rejected |
| `@mdi/font` | whole set by class name | loads a web font with every icon; heavy for a PWA | rejected |

Sources:

- https://tessl.io/registry/tessl/npm-vuetify/files/docs/icons.md
- https://nuxt.vuetifyjs.com/guide/icons/svg-icons.html
- https://lucide.dev/docs/packages/lucide-vue-next
- https://www.mintlify.com/vuetifyjs/vuetify/api/directives/touch
- https://apps.apple.com/us/app/tody/id595339588 (need indicators instead of dates)
- installed `web/node_modules/vuetify/lib/iconsets/mdi-svg.js` and `lib/directives/touch-hold` (checked locally)

## Constraints and assumptions

- Data already on the web: `room.type`, `appliance.type`, `chore.action` (nullable, also in plan items) and `chore.due`. Custom rooms and chores may lack a catalog key, so R2 needs its fallback.
- Colour never carries meaning alone: text stays (as in `ChoreRow`). Decorative icons are `aria-hidden`. Touch targets stay at least 44px (VUE-6).
- Romanian and English texts for R6.

## Impact

- Code areas touched: `web/src/plugins/vuetify.js`, a new `web/src/icons.js`, `RoomsView.vue`, `RoomView.vue`, `ChoresView.vue`, `ChoreRow.vue`, `PlanRow.vue`, `BaseState.vue`, `i18n/locales/pages/{ro,en}.json`. Docs: D32, D108 and KI-today-room-checkoff-1.
- Blast radius: medium. The global icon set changes how every Vuetify component draws its icons, and the existing component tests must still pass.
- Increment budget: fits, at the limit (about 10 files, about 200 lines, one dependency). If planning finds more than 10 files, the Add-button icon on the chores page is dropped first.

## Split and placeholders

The roadmap item is split. This task covers icons and visual states. Gestures become `ui-gestures`, which needs no placeholder: the ⋮ menus keep working.

## Follow-ups

- ui-gestures: long-press on appliance chips and chore rows opens their menu (`v-touch-hold`); swipe right on a plan row records Done (`v-touch`), with the existing Undo.

## Open questions

- None
