---
task: appliances-crud-ui
artifact: pr
branch: appliances-crud-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/24
---

# feat(web): add and rename a room's appliances

## Summary

On the Room page a household member can now add a catalog appliance to the room and rename an appliance, through the existing appliance routes (appliances-write-api). Each appliance chip opens a menu with Rename, and an "Add appliance" button follows the chips. Deleting an appliance follows in appliance-delete-ui.

## Changes

- `web/src/stores/rooms.js`: `addAppliance` (`POST .../rooms/:roomId/appliances`, replaces the room, reloads the chores for the new appliance's catalog chores) and `renameAppliance` (`PATCH .../appliances/:type`, replaces the room, updates the chores' appliance name); a shared `replaceRoom` helper, also used by `rename`. Nothing changes in the stores when a request fails.
- `web/src/stores/chores.js`: `renameAppliance(roomId, type, name)` updates the `appliance.name` copy on that room's chores.
- `web/src/components/ApplianceFormDialog.vue` (new): add (type select limited to the types the room does not have yet, name prefilled with the translated type) or rename (name prefilled with the shown name); trimmed 1–60 character check before sending; the API's `fields.name` and other errors (409, 404, network) shown as translated messages.
- `web/src/views/RoomView.vue`: each appliance chip opens a `v-menu` with Rename; "Add appliance" button after the chips, disabled once the room has all 15 types; 44 px touch targets.
- `web/src/i18n/locales/rooms/{ro,en}.json`: `rooms.appliances.add` and `rooms.appliances.form.*`.
- Tests: `stores/__tests__/rooms.spec.js` (T1, T2) and `views/__tests__/RoomView.spec.js` (T3–T9).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (emulators, `seed:catalog` and `seed`, API and web dev server, signed in):

- Open a room with no appliances: "Add appliance" is enabled; pick a type, the name fills in; Save shows the chip and the type's catalog chores.
- A name of spaces or of 61 characters shows a message by the field and sends no request.
- Click a chip (or focus it and press Enter) → Rename → Save: the chip and the room's chores show the new name without a reload.
- A 409 (type added meanwhile), a 404 (appliance deleted meanwhile) or a network failure shows one translated message in the dialog; the chips do not change.
- A room with all 15 types: "Add appliance" is disabled.
- At 360 px in English: dialogs fit, buttons are 44 px, no horizontal scroll.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- Review F1 (accepted as debt): after an add, the dialog's type select briefly shows the raw type key (for example `windows`) while the chores reload, because the picked type leaves the free types list before the dialog closes.
- Known issue (test report): at 360 px a long appliance name (about 50+ characters) is cut at the chip's edge with no ellipsis; the read-only chips did the same before.

## Follow-ups

- appliance-delete-ui: delete an appliance from the chip menu, with chore count, cascade and 409 retry; finishes roadmap item 23.
- appliance-duplicates: two appliances of one type in a room.
- custom-appliance-types: appliances outside the catalog, without default chores.
- undo-delete: undo a room or appliance delete.
- ui-ux-polish (roadmap #41): swipe or long-press gestures for the appliance and room actions.
