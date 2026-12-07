---
task: rooms-crud-ui
artifact: pr
branch: rooms-crud-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/23
---

# feat(web): add, rename and delete rooms

## Summary

A household member can now add a room from a room type on the Rooms page, and rename or delete a room from its page, also when it still has chores, through the existing room routes (rooms-write-api). Delete names the chores it removes and asks again if the count turned out stale (409). Appliances follow in `appliances-crud-ui`.

## Changes

- `web/src/api/http.js`: `patch(path, body)` and `del(path)` (204 resolves `null`).
- `web/src/stores/rooms.js`: `create`, `rename` and `remove` (optional `?cascade=true`); the store changes only after the request succeeds.
- `web/src/stores/chores.js`: `renameRoom` updates the room name copied into the room's chores; `dropRoom` removes them.
- `web/src/components/RoomFormDialog.vue` (new): create/rename dialog built on Vuetify `v-dialog`; room type from the translated catalog keys, name prefilled from the type (a typed name is kept), checked like the API (trimmed, 1–60 characters), API `fields.name` shown by the field, one translated message for 409/404/other failures. Focus: the type in create mode, the name in rename mode.
- `web/src/components/RoomDeleteDialog.vue` (new): confirmation naming the room and its chore count, Cancel focused on open; plain `DELETE` with 0 chores, "Delete room and N chores" with `?cascade=true` otherwise; a 409 reloads the chores and keeps the dialog open with the cascade wording.
- `web/src/views/RoomsView.vue`: "Add room" button (also with no rooms); opens the new room's page after a create, with its default chores reloaded.
- `web/src/views/RoomView.vue`: Rename and Delete in the header; dialogs kept outside the loading/not-found branches; a `leaving` flag avoids a not-found flash when navigating back to Rooms after a delete.
- `web/src/i18n/locales/rooms/{ro,en}.json`: form, error and delete texts, with plural forms.
- Tests: `http.spec.js` (T1), `rooms.spec.js` (T2–T4), `RoomsView.spec.js` (T5–T8), `RoomView.spec.js` (T9–T12); both view specs unmount after each test.
- Size: 379 production lines in 7 files plus 42 translation lines, over the ~300-line budget because of one-attribute-per-line formatting in the dialog templates; no extra scope, accepted by the user. Every component stays under 200 lines.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (emulators, API and web app running, signed in, onboarding done):

- Rooms page: "Add room" → pick a type (name prefilled), Save with a blank or 61-character name (message, no request), then a valid name: the new room's page opens with its default chores, in Romanian and English.
- Room page: Rename (title and chores' room names change at once); Delete with 0 chores (plain delete) and with chores ("Delete room and N chores", cascade); Cancel has the focus when the delete dialog opens.
- Stale count: open Delete on a room shown with 0 chores, add a chore through the API, confirm: the dialog stays open with the cascade wording; confirm again to delete.
- Errors: 30 rooms (409 on create), a room deleted elsewhere (404 on rename/delete): one translated message, nothing changes.
- 360 px: both dialogs fit, buttons are 44 px; after a delete no scrim or scroll lock stays on `/rooms`.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 2 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- appliances-crud-ui: add, rename and delete a room's appliances, with the same dialogs and the same 409 / cascade rule.
