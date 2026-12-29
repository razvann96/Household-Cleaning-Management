---
task: room-page-checkoff
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: room-page-checkoff, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Step 3 + T1; R2 Step 1 + T2/T4; R3 Step 3 `onSaved` + T2; R4 `undone` event, `message` event + T3; R5 `chores.refresh()` + T2/T3; R6 T4 |
| One logical increment; existing behavior keeps working | pass | Dialog without `roomId` takes the old path (select, `chores.load()`); `TodayNotice` only gains an event Today does not listen to |
| Within the increment budget (files, lines, dependencies) | pass | 6 production files, about 50 lines, no dependency (my estimate agrees) |
| Testable: essential tests mapped to requirements, commands given | pass | T1 to T4 mapped; unit, lint and build commands given; API untouched |
| Concise: under about 200 lines, snippets only for critical parts | pass | 111 lines, one snippet (the load-skip logic, the critical part) |
| Follows `docs/standards/` (rule IDs) | pass | 44 px targets and text-carried meaning kept; no new hardcoded strings (RO and EN keys added) |
| Consistent with `docs/ARCHITECTURE.md` | pass | Web only, existing routes (D79), D232 household-change rule copied from `TodayView` |
| No over-engineering | pass | One prop, one event, one icon; no new component or store method |
| Placeholders recorded, with what removes them | pass | None needed |
| Snippets correct and secure | pass | See notes below |
| Risks identified | pass | Page blank on `chores.load()` is the real risk and is handled and tested |

Checked against the code:

- `plan.drop` returns early on a null plan, and `completeRoom` and `undoAll` call `plan.refresh()`, which swallows errors (`plan.js:48-66, 100-149`).
- `chores.refresh()` returns early when the state is not loaded, never sets "loading" and never rejects (`chores.js:61-75`). `chores.load()` does set "loading" and would blank `RoomView` (`RoomView.vue:44-48`), so skipping the load for a fixed room on a loaded list is needed and correct.
- On a first open with `roomId`, the `selectedId` watch fires null to id and sets the same ticks as `tickFixed`, so there is no conflict. On a later open the value is unchanged, the watch does not fire, and `tickFixed` covers it.
- `roomsOf(chores)` derives the rooms from the chores, so a room without chores is not in `rooms`. The new empty-branch condition covers it, and the existing `today.room.noRooms` text ("No chores yet.") fits.
- `rooms.actions` exists in both locale files, and `today.room.open` is "Bifează o cameră", so "Bifează camera" matches.
- `TodayNotice` already emits `message` for an undo failure, which gives R4's alert.
- `UI_ICONS` has `rename` and `delete`, so `checkoff` fits. `RoomView.spec.js` already imports `enToday`, which the dialog texts need.

## Required changes

None.

## Suggestions

- Step 3 lists the alert's attributes but leaves out `:type="message.type"` and `class="mb-4"` that Today's alert has (`TodayView.vue:131-137`). Without `:type`, an undo failure is not drawn as an error. Copy both.
- In T2, also assert that `room-select` is absent. That is the visible half of R2.
- If a household switch is tested later, `@undone` still refreshes the chores of the new household. That is harmless, so no test is needed.

## Decision

Approved: development can start.
