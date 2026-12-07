---
task: chores-crud-ui
artifact: pr
branch: chores-crud-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/26
---

# feat(chores-crud-ui): add and edit chores from the room page

## Summary

On a Room page a member can now add a custom chore and edit any chore of the room: title, repeat (every N days or once), minutes and assignee or shared pool, through the existing chore routes. The chore list and the Rooms cards update without a reload. Each chore row also shows its repeat for every type (every N days, one-off, on fixed days). Web only; the API is unchanged.

## Changes

- `web/src/choreForm.js` (new): pure helper with the API's checks (title 1–80 trimmed, every 1–365 days or once, 1–240 minutes, assignee a member or the shared pool), the POST body, the PATCH diff (only changed fields, never `recurrence` for a fixed rule) and the mapping of API `fields` errors to form fields.
- `web/src/stores/chores.js`: `members` (from `GET /households/:id`), `create` and `update`, which place the answered chore in due order (as the API's `byNextDueAt`; an unchanged due date keeps its place); `web/src/stores/rooms.js`: `countChores(roomId, delta)` keeps the Rooms card's count current.
- `web/src/components/ChoreFormDialog.vue` (new): one add/edit dialog; reset on open, one request at a time, translated field messages and one general message; a fixed-rule chore shows its repeat read-only.
- `web/src/components/ChoreRow.vue`: repeat text for one-off and fixed chores; an Edit button (44 px, labelled with the chore's title).
- `web/src/components/RoomChores.vue` (new): the Room page's chores section with "Add chore" (also in an empty room), the rows and the dialog; `web/src/views/RoomView.vue` uses it and drops from 204 to 195 lines (VUE-1).
- `web/src/i18n/locales/rooms/{ro,en}.json`: the new texts in Romanian and English.
- Size: about 420 production lines in 9 files, over the ~300 budget; the user accepted it on 2026-12-07 without a split. No new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (with the emulators, the API and the web app running, signed in, on a room's page):

- "Add chore" opens an empty dialog with every 7 days, 15 minutes and the shared pool; empty title, 0 days or 241 minutes show translated messages and send nothing.
- A valid add sends one POST with `title`, `roomId`, `recurrence`, `minutes`, `assignee`; the row appears with its due badge and the Rooms card counts one chore more.
- Edit prefills the chore; changing only the minutes sends PATCH `{ minutes }`; saving without a change sends nothing.
- A seeded fixed-rule chore shows "On fixed days" read-only; a title change sends no `recurrence`.
- A 409, a network failure or a 400 with `fields.minutes` keeps the dialog open with the translated message; the list is unchanged.
- At 360 px, in Romanian: the Edit and Add buttons are reachable by keyboard and at least 44 px tall, with no horizontal scroll.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved (increment budget waived by the user) |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (API 143, web 123; 14 exploratory checks) |

## Tech debt

- None new. TD-appliance-delete-ui-F1 resolved (`RoomView.vue` 195 lines). TD-rooms-chores-views-3 partly resolved: fixed rules show a generic "On fixed days" until `chores-fixed-rule-form`.

## Follow-ups

- chore-delete-ui: delete a chore from its row, with a confirmation.
- chore-form-more-options: effort, importance, notification level, appliance and first due day in a "More options" section.
- chores-fixed-rule-form: create and edit fixed rules and show the rule as text in the row.
- chore-move-ui: move a chore to another room from the edit form.
