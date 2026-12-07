---
task: appliances-crud-ui
artifact: scope
version: 1
status: confirmed            # draft | confirmed (only after the user confirms)
branch: appliances-crud-ui
roadmap_item: appliances-crud-ui
---

# Scope: Add, rename and delete a room's appliances in the web app

## Goal

On the Room page a household member adds a catalog appliance to the room, renames an appliance and deletes it, also when it still has chores, through the existing appliance routes (appliances-write-api). This finishes roadmap item 23 (rooms-crud-ui did the rooms half).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The rooms store gains `addAppliance`, `renameAppliance` and `removeAppliance`, which call the appliance routes and replace the room from the answer (or drop the appliance on 204); the chores store follows: add reloads the chores, rename sets the chores' `appliance.name`, delete drops the room's chores of that type (VUE-2, VUE-3) | Given a loaded store, when `renameAppliance("kitchen", "fridge", "Frigider mic")` resolves, then the kitchen's fridge and its chores show the new name without a reload |
| R2 | Each appliance chip opens a menu with Rename and Delete; an "Add appliance" button follows the chips, also when the room has none | Given a room with a fridge, when the user clicks its chip, then a menu offers Rename and Delete |
| R3 | Add opens a dialog with the catalog appliance types the room does not have yet (translated) and a name prefilled with the type's translated name; with all 15 present the button is disabled | Given a kitchen with a fridge, when the dialog opens, then "fridge" is not offered and the other 14 types are |
| R4 | Add sends `POST .../rooms/:roomId/appliances` with `type`, the trimmed `name` and the UI language as `locale`; on 201 the chip appears and the appliance's default chores are listed | Given a successful add of an oven, then an "Oven" chip shows and the room's chore list includes the oven's catalog chores |
| R5 | Rename opens the dialog prefilled with the shown name and sends `PATCH .../appliances/:type`; on 200 the chip and the chores show the new name | Given a rename of the fridge to "Frigider mic", then the chip reads "Frigider mic" |
| R6 | The name is checked like the API (trimmed, 1–60 characters) before sending, and the API's `fields.name` is shown next to the field (VUE-7) | Given a name of spaces only, when the user saves, then a translated message shows next to the field and no request is sent |
| R7 | Delete opens a confirmation naming the appliance and its chore count (the room's chores with that `appliance.type`); Cancel has the focus; with 0 chores a plain `DELETE`, with N > 0 the button reads "Delete appliance and N chores" and sends `?cascade=true` | Given a fridge with 2 chores, when the user confirms, then `DELETE .../appliances/fridge?cascade=true` is sent |
| R8 | A 409 on a plain delete (stale count) reloads the chores and shows the confirmation again with the new count; nothing is deleted without that second confirmation | Given a fridge shown with 0 chores and `DELETE` answering 409, then the dialog stays open with the new count and the chip is still shown |
| R9 | After a delete the chip and the appliance's chores leave the page; the user stays on the Room page | Given a successful cascade delete of the fridge, then no fridge chip and no fridge chore is shown |
| R10 | A 409 on add (type already there, 400-chore cap), a 404 or another failure shows one translated message in the dialog; the stores do not change | Given `POST` answers 409, then a translated message is shown and the chips are unchanged |

## Out of scope

- Two appliances of one type, custom types, changing an appliance's type (the API has none of these).
- Swipe or long-press gestures; chore counts on the chips; undo of a delete.
- Changes to the room dialogs (`RoomFormDialog`, `RoomDeleteDialog`); full error texts for every status (`validation-messages`); any API change.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Chip opens a `v-menu` (Rename, Delete), "Add appliance" button after the chips | compact; Vuetify documents chips with a menu for per-chip actions; menu items reachable by keyboard | the actions are one tap deeper | chosen (user) |
| `v-list` rows with pencil and trash buttons | actions visible | more space; larger page change | rejected |
| Closable chip (X deletes), click renames | most compact | small X touch target (WCAG 2.5.5 asks 44 px) | rejected |
| Offer the catalog types the room lacks | no avoidable 409 | none | chosen (user) |
| Offer all 15 types, rely on the 409 | simpler list | a known-bad choice offered | rejected |
| Two new dialogs, `ApplianceFormDialog` and `ApplianceDeleteDialog`, following the room dialogs | room code untouched | duplicated count / cascade / 409 logic; about 300 lines, at the budget's edge | chosen (user) |
| Shared delete dialog extracted from `RoomDeleteDialog` | about 230 lines, no duplication | touches the finished room delete | rejected |
| Types from the web catalog locale keys (`catalog.appliances.*`), as rooms-crud-ui did for room types | no request; works without `seed:catalog` | no test keeps them equal to `catalog.json` | chosen |

Sources:

- https://www.mintlify.com/vuetifyjs/vuetify/components/chip
- https://v2.vuetifyjs.com/en/components/chips
- https://ishadeed.com/article/target-size/
- https://www.nngroup.com/articles/confirmation-dialog/

## Constraints and assumptions

- API (appliances-write-api): `POST` 201 and `PATCH` 200 answer the whole room; `DELETE` 204, 409 with chores unless `?cascade=true`, 404 for an unknown room or type; any member may write (D60, D63, D64).
- Vuetify 4.3.6 (`v-menu`, `v-dialog`); `http.js` already has `post`, `patch` and `del`. No new dependency.
- The R8 dialog must stay open through the chores reload, as `RoomDeleteDialog` does (rendered outside the state branches).
- Tests mock `http.js` (TEST-5); R6, R8 and R10 each get an error-case test.

## Impact

- Code areas touched: `web/src/stores/rooms.js`, `stores/chores.js`, `views/RoomView.vue` (or a new appliance-section component if the page grows), new `components/ApplianceFormDialog.vue` and `components/ApplianceDeleteDialog.vue`, `i18n/locales/rooms/{ro,en}.json`.
- Blast radius: low. New actions and dialogs on one page; the read paths stay.
- Increment budget: fits at the edge (about 6 code files, about 300 lines); the plan must keep the dialogs lean.

## Split and placeholders

Not needed.

## Follow-ups

- appliance-duplicates: two appliances of one type in a room (needs an appliance ID instead of the type, a data migration and API changes; reverses D63).
- custom-appliance-types: appliances outside the catalog, with a user-given name and no default chores.
- undo-delete: undo a room or appliance delete (the API keeps nothing to restore today).
- ui-ux-polish (roadmap #41): add swipe or long-press gestures for the appliance and room actions.

## Open questions

- None
