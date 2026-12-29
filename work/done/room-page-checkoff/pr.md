---
task: room-page-checkoff
artifact: pr
branch: room-page-checkoff
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/92
---

# feat(room-page-checkoff): check off a room from the Room page

## Summary

A Room page gets a "Check off room" button. It opens the existing check-off dialog with the room fixed (no room select, the room's due chores ticked as Done). Save shows the same snackbar as Today (counts, Undo, about 8 s), and the chore rows show their new due state without a reload. No API, data or rules change.

## Changes

- `RoomCheckoffDialog.vue`: optional `roomId` prop; the room is fixed, the select is hidden, due chores are ticked, the chores are not reloaded when the list is already loaded (the page does not flash "loading").
- `TodayNotice.vue`: emits `undone` after an undo, so the page can refresh its chores.
- `RoomView.vue`: 44 px check-off button (`data-testid="room-checkoff"`) in the Rename / Delete row, the dialog, `TodayNotice`, a page alert for undo failures, chores refresh after save and undo, household-change handling as on Today.
- `icons.js`, `rooms/en.json`, `rooms/ro.json`: check-off icon and the new button text in RO and EN.
- Tests: `RoomView.spec.js` (button only on a loaded page; fixed room, one POST, counts, rows updated; Undo and failing Undo); Today's check-off tests pass unmodified.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix web run test:unit -- --run --maxWorkers=2
npm --prefix web run lint
npm --prefix web run build
```

Manual: open a room page and press "Check off room": the select is absent and the due chores are ticked. Save shows the snackbar and the rows lose their Overdue/Today badge. Undo restores them. On a phone width the three buttons wrap.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- None
