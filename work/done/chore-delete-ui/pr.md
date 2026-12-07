---
task: chore-delete-ui
artifact: pr
branch: chore-delete-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/27
---

# feat(chores): delete a chore from its row

## Summary

On the Room page a household member can now delete any chore of the room from its row, after a confirmation, through the existing `DELETE .../chores/:choreId` route (chores-write-api). The row disappears and the room's chore count drops by one without a reload; the chore's completion history stays (D61). A 404 (the chore is already gone) counts as deleted. The change is web only.

## Changes

- `web/src/stores/chores.js`: `remove(id)` sends `DELETE .../chores/:choreId`, treats a 404 as deleted, then removes the chore and lowers its room's `choreCount` in the rooms store by 1. Any other failure rejects and changes nothing.
- `web/src/components/ChoreDeleteDialog.vue` (new): built like `ApplianceDeleteDialog`. It names the chore, says that its history stays, gives Cancel the focus when it opens, sends one request at a time and shows one translated error on failure.
- `web/src/components/ChoreRow.vue`: the Edit button becomes a ⋮ menu (44 × 44 button labelled "Actions for {title}", as the appliance chips) with Edit and Delete.
- `web/src/components/RoomChores.vue`: opens the delete dialog for the chosen chore; the dialog stays mounted outside the list, so deleting the last chore closes it cleanly.
- `web/src/i18n/locales/rooms/{ro,en}.json`: `rooms.chore.actionsLabel` and `rooms.chore.delete.{title,message,confirm,error}`; the unused `rooms.chore.editLabel` is removed.
- Tests: `stores/__tests__/chores.spec.js` (T1, T2), `views/__tests__/RoomView.spec.js` (T3–T6); the four chore edit tests now open the row menu first.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (emulators, `seed:catalog` and `seed`, API and web dev server, signed in, a room with at least two chores):

- Each chore row has one ⋮ button (44 × 44, labelled with the chore's title); its menu offers Edit and Delete, and Edit opens the prefilled chore dialog.
- Keyboard only: Tab to ⋮, Enter, arrows to Delete, Enter: the dialog "Delete {title}?" says that the history stays and Cancel has the focus; Cancel sends nothing.
- Confirm: one DELETE, the row disappears, and the Rooms card shows one chore less; the chore's completions stay in Firestore.
- Delete the same chore in a second tab first, then confirm: the row goes with no error (404).
- A 500, 403 or network failure keeps the dialog open with one translated error; the row stays.
- At 360 px, in Romanian and English: the menu and the dialog fit, with 44 px targets and no horizontal scroll.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None new. Review F1 (nit): a missing blank line in `RoomView.spec.js:420`, to add when the file is next touched.
- Known issue (test report): after a confirmed delete the keyboard focus falls to `<body>`, because the ⋮ button that opened the dialog leaves with its row.

## Follow-ups

- undo-delete: undo a delete (already planned; the API keeps nothing to restore).
