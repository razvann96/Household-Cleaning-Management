---
task: onboarding-tick-list
artifact: scope
version: 1
status: confirmed
branch: onboarding-tick-list
roadmap_item: onboarding-tick-list
---

# Scope: Untick rooms, appliances and chores on the onboarding page

## Goal

After choosing a home template, the user can open a "Customise" panel, untick the rooms, appliances and chores they do not want and create the household without them. This is the web half of roadmap item 22; the API half (`exclude` on `POST /api/households`) shipped as `onboarding-exclusions`.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | After a template is picked, a collapsed "Customise" panel under the name field loads `GET /api/catalog/templates/:id` and shows a `v-treeview` of the rooms, each with its appliances and the room's own chores, all ticked; names come from the web locale files | Given the house template picked, when the panel is opened, then 11 rooms are listed, each ticked, with their appliances and chores, named in the UI language |
| R2 | Room IDs and chore IDs are built as the API builds them (`kitchen`, `bedroom-2`; `<roomId>--<choreKey>`) | Given the house template, then the two bedrooms are `bedroom` and `bedroom-2` and a kitchen chore is `kitchen--<choreKey>` |
| R3 | Create sends `exclude: { rooms, appliances: [{ roomId, type }], chores }` from the unticked items only; an item under an unticked parent is not listed separately | Given `bedroom-2` unticked and one kitchen chore unticked, then the body has `exclude: { rooms: ["bedroom-2"], chores: ["kitchen--<key>"] }` |
| R4 | Nothing unticked means no `exclude` field, so the body is as before | Given the panel never opened or all ticked, then the POST body has no `exclude` |
| R5 | A running "X rooms, Y chores" count (ticked items, Romanian plural forms kept) is shown in the panel header | Given one room unticked, then the count drops by that room and its chores |
| R6 | With every room unticked, Create is disabled and a hint says at least one room is needed | Given all rooms unticked, then the Create button is disabled and the hint is visible |
| R7 | Picking another template reloads the tree and resets it to all ticked | Given `bedroom-2` unticked on house, when studio is picked and house again, then everything is ticked |
| R8 | A failed tree load shows a translated error with a reason and Retry inside the panel; Create still works with the whole template | Given the template route fails, then the panel shows the error and Create sends no `exclude` |
| R9 | An API 400 on `fields.exclude` shows the general create error (a stale client) | Given the API answers 400 `fields.exclude`, then the create error message is shown and nothing is navigated |

## Out of scope

- Any API change (`exclude` and the template route exist); the room freshness, calendar and other pages.
- Tick lists for later changes to an existing household (the Rooms and Room pages do that).
- Remembering the ticks across templates or reloads; a `v-stepper` second step.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Template route plus web i18n names, ID rules copied into the web | web only, one extra request | the two ID rules live in two places (a test pins them to the API's output) | chosen (user) |
| New API preview route with IDs and names | one source of truth | a second slice | rejected (user) |
| Collapsed "Customise" panel under the name field | ignoring it creates the whole template | one more control on the page | chosen (user) |
| Second step in a `v-stepper` | explicit | heavy for a mostly skipped feature | rejected (user) |
| Disable Create when no room is ticked | no avoidable 400 | needs a hint | chosen (user) |

Sources:

- `api/src/catalog/build.js` (`buildRooms`, `buildChores`, `withoutExcluded`), `api/src/catalog/templates.js` (the template document shape)
- `work/done/onboarding-exclusions/scope.md`; Vuetify `v-treeview` (already in Vuetify 4.3.6)

## Constraints and assumptions

- Web only: `OnboardingView.vue`, a new tick-list component and a pure helper (tree, IDs, `exclude`); strings in `web/src/i18n/locales/` (RO and EN); no new dependency; one tick state, reset when the template changes.
- The API limits (at most 200 `exclude` entries, no empty home) hold: unticking a parent sends one entry, and Create is disabled with no room ticked.
- Needs `seed:catalog` run, as the page already does (empty state exists).

## Impact

- Code areas touched: `web/src/views/OnboardingView.vue`, new `OnboardingTickList.vue` and `onboardingTree.js`, `web/src/stores/household.js` (pass `exclude`), locale files, tests; `docs/ARCHITECTURE.md`, `README.md` and the roadmap through task-doc-updates.
- Blast radius: low. Default path unchanged when nothing is unticked.
- Increment budget: fits (about 200 production lines, 4 to 6 files, no dependency).

## Follow-ups

- None new.

## Open questions

- None
