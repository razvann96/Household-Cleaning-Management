---
task: chore-delete-ui
artifact: scope
version: 1
status: confirmed            # draft | confirmed (only after the user confirms)
branch: chore-delete-ui
roadmap_item: chore-delete-ui
---

# Scope: Delete a chore from its row

## Goal

On a Room page, a member can delete any chore of the room from its row, after a confirmation. The row disappears and the room's chore count drops by one, with no reload. The chore's completion history stays (D61).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Each chore row has one actions menu button (at least 44 px, keyboard-reachable, labelled with the chore's title) with Edit and Delete; Edit opens the chore dialog as before | Given a chore, when the user opens its menu and chooses Edit, then the chore dialog opens prefilled, as in chores-crud-ui R4 |
| R2 | Delete opens a confirmation dialog that names the chore, says that its history stays and puts the focus on Cancel | Given a chore, when the user chooses Delete, then a dialog titled with the chore's title opens with Cancel focused; Cancel closes it with no request |
| R3 | Confirming sends `DELETE .../chores/:choreId`; on 204 the dialog closes, the row leaves the list and the room's `choreCount` in the rooms store drops by 1 | Given a room with 3 chores, when the user confirms the delete of one, then one DELETE is sent, the list shows 2 chores and the Rooms card shows 2, without a reload |
| R4 | A 404 (the chore is already gone) counts as deleted, as in R3, with no error | Given a DELETE answered 404, when the user confirms, then the dialog closes, the row is removed and the count drops by 1 |
| R5 | Any other failure (network, 403, 500) keeps the dialog open with one translated error; the stores stay unchanged; one request at a time | Given a DELETE answered 500, when the user confirms, then the dialog shows the error and the list and the count are unchanged |
| R6 | All new text is in Romanian and English | Given each locale, when the menu and the dialog show, then every label comes from `rooms/{ro,en}.json` |

## Out of scope

- Undoing a delete: the API keeps nothing to restore (follow-up `undo-delete`).
- Deleting several chores at once; deleting from the Today page (`today-ui`).
- Any API change: the route and its `choreCount` update exist since `chores-write-api`.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Confirmation dialog (as `RoomDeleteDialog`, `ApplianceDeleteDialog`) | the project's pattern (D64, D92); works with a hard delete | one extra tap | chosen |
| Delete at once, then an undo snackbar | less friction; Material and most guides prefer it for reversible deletes | needs a soft delete or restore in the API, which does not exist | rejected (`undo-delete`) |
| Row menu ⋮ with Edit and Delete (`v-menu`, as the appliance chips, D89) | the row stays calm at 360 px; one place for more actions later | Edit takes one more tap; the Edit tests change | chosen (user) |
| A second Delete button in the row | smallest change | the row gets crowded at 360 px | rejected |
| Delete inside the edit dialog | the row stays the same | delete is hidden; differs from rooms and appliances | rejected |
| A 404 shown as an error (as the appliance delete) | same handling as the appliance delete | the user sees an error for a chore that is gone anyway | rejected; 404 counts as deleted (user) |

Sources:

- https://m2.material.io/design/communication/confirmation-acknowledgement.html
- https://www.smashingmagazine.com/2024/09/how-manage-dangerous-actions-user-interfaces/
- https://notes.andymatuschak.org/zXH4ASvHNz488hCNgrBjQJK
- https://www.mintlify.com/vuetifyjs/vuetify/components/menu

## Constraints and assumptions

- API: `DELETE /api/households/:householdId/chores/:choreId` answers 204 or 404. It lowers the room's `choreCount` and keeps the completions.
- Vuetify 4.3.6 only (`v-menu`, `v-dialog`), with no new dependency. Touch targets are at least 44 px and the page works at 360 px (VUE-6).
- The store's delete removes the chore by ID and lowers the count of the chore's room, read from the chore before the request.

## Impact

- Code areas touched: `components/ChoreRow.vue` (menu), a new `components/ChoreDeleteDialog.vue`, `components/RoomChores.vue`, `stores/chores.js` (`remove`), `i18n/locales/rooms/{ro,en}.json`.
- Blast radius: low. The change is web only and touches the Room page and the chores store; the API is unchanged.
- Increment budget: fits. About 130 production lines in 6 files (dialog about 80, row about 25, section about 10, store about 15).

## Split and placeholders

Not needed.

## Follow-ups

- None new (`undo-delete` already exists).

## Open questions

- None
