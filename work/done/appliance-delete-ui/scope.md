---
task: appliance-delete-ui
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: appliance-delete-ui
roadmap_item: appliance-delete-ui
---

# Scope: Delete a room's appliance in the web app

## Goal

On the Room page a household member deletes an appliance from its chip menu, with its chores, through the existing `DELETE .../appliances/:type` route (appliances-write-api). With rooms-crud-ui and appliances-crud-ui this finishes the room and appliance management in the web app.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The rooms store gains `removeAppliance(roomId, type, { cascade })`, which calls `DELETE .../appliances/:type` (`?cascade=true` only with cascade) and drops the appliance from the room and its chores from the chores store (`chores.dropAppliance`), without a reload; on failure it rejects with the `ApiError` and changes nothing | Given a loaded store, when `removeAppliance("kitchen", "fridge", { cascade: true })` resolves, then the kitchen has no fridge and no chore of the kitchen's fridge is listed |
| R2 | Each appliance chip menu offers Delete after Rename | Given a room with a fridge, when the user clicks its chip, then the menu offers Rename and Delete |
| R3 | Delete opens a confirmation naming the appliance and the number of its chores shown on the page (0 included); Cancel has the focus, so Enter does not delete | Given a fridge with 2 chores, when Delete is chosen, then the dialog names the fridge and "2 chores" and Cancel is focused |
| R4 | Confirm sends cascade only when the shown count is above 0; on 204 the dialog closes, the chip and its chores disappear and the type is offered again by "Add appliance" | Given a confirmed delete of a fridge with 2 chores, then the request has `?cascade=true`, the fridge chip is gone and "fridge" is offered in the add dialog |
| R5 | A 409 (chores added since the count) reloads the chores and shows the new count in the open dialog, for the user to confirm again; nothing is deleted | Given a shown count of 0 and an API answering 409, then the dialog stays open with the new count and the chip is still there |
| R6 | A 404, a network failure or a failed reload after a 409 shows one translated message in the dialog; the stores do not change | Given `DELETE` answers 404, then a translated error is shown and the chips are unchanged |
| R7 | The add dialog keeps the types it was opened with while it is open, so the picked type keeps its translated label until the chores reload ends (removes TD-appliances-crud-ui-F1) | Given an add of a dishwasher whose chores reload is pending, then the select still shows the translated name, never `dishwasher` |

## Out of scope

- Undo of a delete (follow-up `undo-delete`); swipe or long-press gestures (`ui-ux-polish`).
- Changes to `RoomDeleteDialog`, `RoomFormDialog` or a shared delete dialog.
- Deleting the completions of the deleted chores (the API keeps them as history); any API change.
- Full error texts for every status (`validation-messages`); the long-name chip issue (KI-appliances-crud-ui-1).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| A new `ApplianceDeleteDialog` following `RoomDeleteDialog` | room code untouched; the split in appliances-crud-ui planned it | about 60 duplicated lines | chosen (user) |
| One shared `DeleteConfirmDialog` for rooms and appliances | less duplication | changes the room dialog (navigation, `deleting` event); more lines and risk | rejected |
| Always confirm, also with 0 chores | the delete cannot be undone; same as rooms | one tap more | chosen (user) |
| Delete at once with 0 chores | faster | no protection against a mis-tap; differs from rooms | rejected |
| Undo snackbar instead of a confirmation | fewer interruptions (NN/g, Smashing) | the API keeps nothing to restore | rejected (follow-up `undo-delete`) |
| Fix TD-appliances-crud-ui-F1 here | same page, small change | one more file | chosen (user) |

Sources:

- https://www.nngroup.com/articles/confirmation-dialog/
- https://www.smashingmagazine.com/2024/09/how-manage-dangerous-actions-user-interfaces
- https://blog.logrocket.com/ux-design/ux-reversible-actions-framework/

## Constraints and assumptions

- API (appliances-write-api): `DELETE .../rooms/:roomId/appliances/:type` answers 204, 404 (`room` or `appliance` missing), 409 when the appliance has chores and `cascade` is not the exact string `true`; any member may delete (D60, D63, D64).
- The shown count is the chores store's chores of that room and type, as `RoomDeleteDialog` counts the room's (the count confirmed is the count sent).
- Vuetify 4.3.6, `http.js` has `del`. No new dependency. Tests mock `http.js` (TEST-5); R5 and R6 each get an error-case test.

## Impact

- Code areas touched: `web/src/stores/rooms.js`, `stores/chores.js`, `views/RoomView.vue`, new `components/ApplianceDeleteDialog.vue`, `components/ApplianceFormDialog.vue` (R7), `i18n/locales/rooms/{ro,en}.json`.
- Blast radius: low. One new action and dialog on one page; the add dialog's type list only changes while it is open.
- Increment budget: fits (6 code files, about 150 production lines, measured from `RoomDeleteDialog.vue` at 103 lines).

## Split and placeholders

Not needed.

## Follow-ups

- None new (`undo-delete`, `ui-ux-polish` already listed).

## Open questions

- None
