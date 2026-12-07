---
task: rooms-crud-ui
artifact: scope
version: 1
status: confirmed            # draft | confirmed (only after the user confirms)
branch: rooms-crud-ui
roadmap_item: rooms-crud-ui
---

# Scope: Add, rename and delete rooms in the web app

## Goal

A household member adds a room from a room type, renames a room and deletes it, also when it still has chores, from the Rooms and Room pages, through the existing room routes (rooms-write-api). Appliances follow in `appliances-crud-ui`.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `http.js` gains `patch` and `del`; the rooms store gains `create`, `rename` and `remove` actions that call the room routes and update `rooms` from the answer; the chores store follows (a rename sets its chores' `room.name`, a delete drops them) (VUE-2, VUE-3) | Given a loaded store, when `rename("kitchen", "Bucătărie mare")` resolves, then `roomById("kitchen").name` is the new name without a reload |
| R2 | The Rooms page, also when it has no rooms, has an "Add room" button opening a dialog with a room type (the translated catalog room types) and a name prefilled with the type's translated name | Given the dialog, when the user picks "bathroom", then the name field shows the translated name of that type |
| R3 | Create sends `POST .../rooms` with `type`, the trimmed `name` and the UI language as `locale`; on 201 the room is added, the chores store reloads (the room's default chores) and the new room's page opens | Given a successful create, then the path is `/rooms/<new id>` and its default chores are listed |
| R4 | The Room page header has rename and delete actions; rename opens a dialog prefilled with the current name; on 200 the title and the chores' room names show the new name | Given a rename to "Living", then the page title is "Living" and the chores store holds `room.name` "Living" for the room's chores |
| R5 | The name is checked like the API (trimmed, 1–60 characters) before sending, and the API's `fields.name` is shown next to the field (VUE-7) | Given a name of spaces only, when the user saves, then a translated message shows next to the field and no request is sent |
| R6 | Delete opens a confirmation naming the room and its chore count (from the chores store); Cancel gets the focus when it opens; with 0 chores it sends a plain `DELETE`, with N > 0 the button reads "Delete room and N chores" and sends `?cascade=true` | Given a room with 5 chores, when the user confirms, then `DELETE .../rooms/<id>?cascade=true` is sent |
| R7 | A 409 on a plain delete (stale count) reloads the chores and shows the confirmation again with the cascade wording; nothing is deleted without that second confirmation | Given a room shown with 0 chores and `DELETE` answering 409, then the dialog stays open with the new count and the room is still listed |
| R8 | After a delete the room and its chores leave the stores and the user lands on Rooms | Given a successful delete, then `/rooms` no longer lists the room |
| R9 | A 409 on create (30 rooms, 400 chores), a 404 or another failure shows one translated message in the dialog; the stores do not change | Given `POST` answers 409, then a translated message is shown and the rooms list is unchanged |

## Out of scope

- Appliances (add, rename, delete): follow-up `appliances-crud-ui`, with the same dialogs.
- Room menus on the Rooms page cards; undo of a delete (the API has none).
- Full error texts for every status (`validation-messages`); any API change.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Rooms only; appliances in a follow-up | fits the budget; RoomView stays under 200 lines (VUE-1) | item 23 finishes in two tasks | chosen (user) |
| Rooms and appliances with shared dialogs | one task for item 23 | about 330 lines, over the budget | rejected |
| Chore count up front, cascade in one confirmation; 409 asks again | one confirmation; names what is lost (NN/g, Smashing) | the count can be stale (handled by R7) | chosen (user) |
| Plain DELETE, then a second dialog on 409 | the API decides | two confirmations whenever the room has chores | rejected |
| Add on Rooms, rename and delete on the Room page | each action where its object is shown; new room's chores visible at once | two pages touched | chosen (user) |
| Room types from the web catalog locale keys (`catalog.roomTypes.*`) | no request; works without `seed:catalog` (KI-onboarding-ui-1); today the same 9 keys as `catalog.json` | no test keeps the key sets equal (D53's test compares the names files only); a key the API lacks answers 400 `fields.type` | chosen |
| `GET /api/catalog/room-types` | the stored catalog | one more request and loading state; empty without `seed:catalog` | rejected |
| Vuetify `v-dialog` + `v-card` (installed 4.3.6, D31) | no dependency; keeps focus inside (`retainFocus`, confirmed in the installed source) | none | chosen |
| `vuetify-use-dialog` / `vuetify-confirm-dialog` (promise wrappers) | `await confirm()` | a runtime dependency; Vuetify 4 support unconfirmed | rejected |

Sources:

- https://mintlify.com/vuetifyjs/vuetify/components/dialog
- https://npmjs.com/package/vuetify-use-dialog
- https://npmjs.com/package/vuetify-confirm-dialog
- https://www.nngroup.com/articles/confirmation-dialog/
- https://www.smashingmagazine.com/2024/09/how-manage-dangerous-actions-user-interfaces
- https://primer.style/product/components/confirmation-dialog/guidelines

## Constraints and assumptions

- API (rooms-write-api): `POST` 201 with the room and its default chores created; `PATCH` 200 with the room (the chores' `room.name` copies updated); `DELETE` 204, 409 with chores unless `?cascade=true`, 404; any member may write (D60).
- Room types offered are the keys of `catalog.roomTypes` in the web locale; the API rejects any other with 400 `fields.type`.
- `RoomView` renders from store states: a chores reload (`state` `loading`) replaces the loaded branch, and a room removed from the store shows the not-found state. The plan must keep the R7 dialog open through the reload and navigate on R8 without a not-found flash.
- No new dependency. Tests mock `http.js` (TEST-5); R5, R7 and R9 each get an error-case test.

## Impact

- Code areas touched: `web/src/api/http.js`, `stores/rooms.js`, `stores/chores.js` (rename the room copies, drop a room's chores), `views/RoomsView.vue`, `views/RoomView.vue`, new dialog components in `components/` (room form, delete confirmation), `i18n/locales/rooms/{ro,en}.json`.
- Blast radius: low. New actions and dialogs; the read paths stay as they are.
- Increment budget: fits (about 7 code files, about 220 lines, plus two translation files).

## Split and placeholders

This task is the rooms half of item 23; `appliances-crud-ui` adds the appliance actions to the Room page. No placeholder in code: the appliance chips stay read-only.

## Follow-ups

- appliances-crud-ui: add, rename and delete a room's appliances (the same dialogs, the same 409 / cascade rule, D64).

## Open questions

- None
