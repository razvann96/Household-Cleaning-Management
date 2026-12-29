---
task: room-page-checkoff
artifact: scope
version: 1
status: confirmed
branch: room-page-checkoff
roadmap_item: room-page-checkoff
---

# Scope: Check off a room from the Room page

## Goal

On a Room page, a member checks off that room's chores in one step (done or skipped, optional total time) and can undo it from the snackbar, as on Today, without picking the room again.

## Requirements

Routes used (exist, D79): `POST .../rooms/:roomId/completions` and `DELETE .../completions/:completionId`; no API change.

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A "Check off room" button (44 px, icon, `data-testid="room-checkoff"`) sits in the Rename / Delete row of a loaded Room page | Given a loaded Room page, when it renders, then the button is shown; while loading, on an error or on "not found" it is not |
| R2 | `RoomCheckoffDialog` takes an optional `roomId`: the room is fixed, the select is hidden and that room's due chores are ticked as Done | Given the dialog opened with `roomId`, then no room select is shown and the room's chores are listed with the due ones ticked; without `roomId` it behaves as today (select shown, nothing ticked until a room is picked) |
| R3 | Save sends one room request for this room and shows the existing snackbar (counts, Undo, about 8 s) through `TodayNotice` | Given two ticked chores, when Save is tapped, then one POST for the room is sent and the snackbar reads "<room>: 2 done, 0 skipped" |
| R4 | Undo in that snackbar deletes every recorded completion; a failure shows a page alert | Given the snackbar, when Undo is tapped, then each completion is deleted; given a failing DELETE, then an alert with the reason is shown |
| R5 | After a save or an undo the room's chore rows show their new due state without a reload | Given a due chore ticked as Done, when saved, then its row no longer shows Overdue or Today |
| R6 | The Today page is unchanged | Given the existing Today check-off tests, when run, then they pass unmodified |

## Out of scope

- Check-off from the Rooms list or the All chores page.
- Add photo for a room check-off (a room answer has none, D79).
- Any API, data or rules change.
- Redesigning `TodayNotice` (it is reused as it is; its name stays).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Dialog with an optional `roomId` prop, room fixed | One component, one set of tests, no select on a page that already knows the room | One more prop and a branch in the template | chosen |
| Dialog with the room preselected but changeable | Smallest dialog change | A select that makes no sense on a Room page | rejected |
| Reuse `TodayNotice` for the result | Same counts and Undo, already tested, no new code | Name says "Today" | chosen |
| A new simple snackbar without Undo | Smaller | A mistaken whole-room tick cannot be taken back | rejected |
| Button in the Rename / Delete row | Next to the other room actions | Row gets a third button on phones | chosen |
| Button above the chores list | Close to the rows | A second place for room actions | rejected |

Sources:

- Project code only: `RoomCheckoffDialog.vue`, `TodayNotice.vue`, `stores/plan.js`, `RoomView.vue`, `work/done/today-room-checkoff/scope.md`.

## Constraints and assumptions

- Vue 3, Vuetify 4, Pinia and vue-i18n as in the project; no new dependency.
- The plan store's `completeRoom` and `undoAll` work off Today: they drop from and refresh a plan that may be null (checked in the code); the chores store is refreshed by this task for R5 (live listeners may also do it).
- New texts in RO and EN (`rooms` locale files); the dialog's other texts are reused.
- The snackbar and the alert follow the household-change rule of `TodayNotice` (D232).

## Impact

- Code areas touched: `web/src/views/RoomView.vue` (button, dialog, `TodayNotice`, page alert), `web/src/components/RoomCheckoffDialog.vue` (`roomId` prop), `web/src/i18n/locales/rooms/{en,ro}.json`, tests of both.
- Blast radius: low; web only, Today uses the dialog without the prop.
- Increment budget: fits (about 40 lines of production code, 4 files).

## Split and placeholders

None.

## Follow-ups

- None.

## Open questions

- None
