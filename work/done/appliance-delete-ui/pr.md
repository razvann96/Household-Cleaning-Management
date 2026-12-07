---
task: appliance-delete-ui
artifact: pr
branch: appliance-delete-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/25
---

# feat(web): delete a room's appliance from its page

## Summary

On the Room page a household member can now delete an appliance from its chip menu, together with its chores, through the existing `DELETE .../appliances/:type` route (appliances-write-api). A confirmation names the appliance and the number of its chores. With rooms-crud-ui and appliances-crud-ui this finishes room and appliance management in the web app. The add dialog also keeps its type list while open, which removes TD-appliances-crud-ui-F1.

## Changes

- `web/src/stores/rooms.js`: `removeAppliance(roomId, type, { cascade })` sends `DELETE .../appliances/:type` (with `?cascade=true` only when cascade is set), then removes the appliance from the room and its chores from the chores store, without a reload. If the request fails, nothing changes.
- `web/src/stores/chores.js`: `dropAppliance(roomId, type)` removes that room's chores for the appliance type. Chores with no appliance are never removed.
- `web/src/components/ApplianceDeleteDialog.vue` (new): built like `RoomDeleteDialog`. It counts the appliance's chores from the chores store, gives Cancel the focus when it opens and sends cascade only when the count is above 0. A 409 reloads the chores and shows the new count so the user can confirm again. A 404, a network failure or a failed reload shows one translated message.
- `web/src/views/RoomView.vue`: Delete follows Rename in each chip menu (44 px touch target); the dialog is rendered under the room.
- `web/src/components/ApplianceFormDialog.vue`: the offered types are copied when the dialog opens, so the picked type keeps its translated label while the chores reload (removes TD-appliances-crud-ui-F1).
- `web/src/i18n/locales/rooms/{ro,en}.json`: `rooms.appliances.delete.{title,message,confirm,error}`.
- Tests: `stores/__tests__/rooms.spec.js` (T1), `views/__tests__/RoomView.spec.js` (T2–T6). `views/__tests__/SignInView.spec.js` now waits longer for the lazily loaded rooms page after sign-in. This test was flaky on `main` too.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (emulators, `seed:catalog` and `seed`, API and web dev server, signed in, a room with appliances):

- Click an appliance chip: the menu offers Rename and Delete.
- Delete opens a dialog that names the appliance and the number of its chores ("Delete appliance and 2 chores"); Cancel has the focus, so Enter does not delete.
- Confirm: the chip and its chores disappear without a reload, and the type is offered again by "Add appliance".
- With 0 chores shown, add a chore for the appliance elsewhere, then confirm: the dialog stays open with the new count, and nothing is deleted until the user confirms again.
- A 404 (appliance already deleted) or a network failure shows one translated message in the dialog; the chips do not change.
- Add an appliance on a slow network: the type select keeps the translated name until the dialog closes.
- At 360 px, in Romanian and English: the dialog fits and its buttons are 44 px.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 2 | approved |
| Tests | `test-report.md`, round 2 | pass |

## Tech debt

- Review F1 (accepted as debt): `web/src/views/RoomView.vue` is 204 lines, a little over VUE-1's limit of about 200. Split it in the next task that changes it.
- The new Romanian plural texts share TD-rooms-chores-views-F2: there is no "de" for 20 or more.
- Known issue (test report): the API suite hung once in `test/seed-demo.test.js`, and the rerun passed in 10 s. It did not happen again, and the cause is unknown. This task does not touch the API.

## Follow-ups

- undo-delete: undo a room or appliance delete.
- ui-ux-polish (roadmap #41): swipe or long-press gestures for the appliance and room actions.
