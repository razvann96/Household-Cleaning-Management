---
task: appliances-crud-ui
artifact: scope
version: 2
status: confirmed        # draft | confirmed (only after the user confirms)
branch: appliances-crud-ui
roadmap_item: appliances-crud-ui
---

# Scope: Add and rename a room's appliances in the web app

## Goal

On the Room page a household member adds a catalog appliance to the room and renames an appliance, through the existing appliance routes (appliances-write-api). Delete follows in appliance-delete-ui, which finishes roadmap item 23 (rooms-crud-ui did the rooms half).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The rooms store gains `addAppliance` and `renameAppliance`, which call the appliance routes and replace the room from the answer; the chores store follows: add reloads the chores, rename sets the chores' `appliance.name` (VUE-2, VUE-3) | Given a loaded store, when `renameAppliance("kitchen", "fridge", "Frigider mic")` resolves, then the kitchen's fridge and its chores show the new name without a reload |
| R2 | Each appliance chip opens a menu with Rename (the only item until appliance-delete-ui adds Delete); an "Add appliance" button follows the chips, also when the room has none | Given a room with a fridge, when the user clicks its chip, then a menu offers Rename |
| R3 | Add opens a dialog with the catalog appliance types the room does not have yet (translated) and a name prefilled with the type's translated name; with all 15 present the button is disabled | Given a kitchen with a fridge, when the dialog opens, then "fridge" is not offered and the other 14 types are |
| R4 | Add sends `POST .../rooms/:roomId/appliances` with `type`, the trimmed `name` and the UI language as `locale`; on 201 the chip appears and the appliance's default chores are listed | Given a successful add of an oven, then an "Oven" chip shows and the room's chore list includes the oven's catalog chores |
| R5 | Rename opens the dialog prefilled with the shown name and sends `PATCH .../appliances/:type`; on 200 the chip and the chores show the new name | Given a rename of the fridge to "Frigider mic", then the chip reads "Frigider mic" |
| R6 | The name is checked like the API (trimmed, 1–60 characters) before sending, and the API's `fields.name` is shown next to the field (VUE-7) | Given a name of spaces only, when the user saves, then a translated message shows next to the field and no request is sent |
| R7 | A 409 on add (type already there, 400-chore cap), a 404 or another failure shows one translated message in the dialog; the stores do not change | Given `POST` answers 409, then a translated message is shown and the chips are unchanged |

## Out of scope

- Deleting an appliance (moved to appliance-delete-ui, see Split).
- Two appliances of one type, custom types, changing an appliance's type (the API has none of these).
- Swipe or long-press gestures; chore counts on the chips.
- Changes to the room dialogs (`RoomFormDialog`, `RoomDeleteDialog`); full error texts for every status (`validation-messages`); any API change.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Chip opens a `v-menu`, "Add appliance" button after the chips | compact; Vuetify documents chips with a menu for per-chip actions; menu items reachable by keyboard | the actions are one tap deeper | chosen (user) |
| `v-list` rows with pencil and trash buttons | actions visible | more space; larger page change | rejected |
| Closable chip (X deletes), click renames | most compact | small X touch target (WCAG 2.5.5 asks 44 px) | rejected |
| Keep the menu with Rename only until Delete lands | the chip's behavior does not change between tasks; the follow-up only adds an item | a one-item menu for a while | chosen (user, v2) |
| Chip opens the rename dialog directly | less code now | the follow-up must change the chip to a menu | rejected |
| Offer the catalog types the room lacks | no avoidable 409 | none | chosen (user) |
| Offer all 15 types, rely on the 409 | simpler list | a known-bad choice offered | rejected |
| A new `ApplianceFormDialog` following `RoomFormDialog` | room code untouched | some duplicated form logic | chosen (user) |
| Types from the web catalog locale keys (`catalog.appliances.*`), as rooms-crud-ui did for room types | no request; works without `seed:catalog` | no test keeps them equal to `catalog.json` | chosen |

Sources:

- https://www.mintlify.com/vuetifyjs/vuetify/components/chip
- https://v2.vuetifyjs.com/en/components/chips
- https://ishadeed.com/article/target-size/

## Constraints and assumptions

- API (appliances-write-api): `POST` 201 and `PATCH` 200 answer the whole room; 404 for an unknown room or type; any member may write (D60, D63, D65).
- Vuetify 4.3.6 (`v-menu`, `v-dialog`); `http.js` already has `post` and `patch`. No new dependency.
- Tests mock `http.js` (TEST-5); R6 and R7 each get an error-case test.

## Impact

- Code areas touched: `web/src/stores/rooms.js`, `stores/chores.js`, `views/RoomView.vue` (or a new appliance-section component if the page grows), new `components/ApplianceFormDialog.vue`, `i18n/locales/rooms/{ro,en}.json`.
- Blast radius: low. New actions and one dialog on one page; the read paths stay.
- Increment budget: fits after the split (about 5 code files; the plan estimates lines from the measured room dialogs, e.g. `RoomFormDialog.vue` at 147 lines).

## Split and placeholders

Version 1 (add, rename, delete) measured about 360–380 production lines, over the ~300 budget (critique round 1, C1); the user chose to split. This task covers add and rename. appliance-delete-ui takes the former R7–R9: the confirmation with the chore count and cascade, the 409 retry with the new count, removing the chip and its chores (`ApplianceDeleteDialog`, `rooms.removeAppliance`, `chores.dropAppliance`, the `delete.*` keys). No placeholder: until then the menu has no Delete item and the API's delete route is simply not used by the web app.

## Follow-ups

- appliance-delete-ui: delete an appliance from the chip menu, with chore count, cascade and 409 retry (former R7–R9); finishes roadmap item 23.
- appliance-duplicates: two appliances of one type in a room (needs an appliance ID instead of the type, a data migration and API changes; reverses D63).
- custom-appliance-types: appliances outside the catalog, with a user-given name and no default chores.
- undo-delete: undo a room or appliance delete (the API keeps nothing to restore today).
- ui-ux-polish (roadmap #41): add swipe or long-press gestures for the appliance and room actions.

## Open questions

- None
