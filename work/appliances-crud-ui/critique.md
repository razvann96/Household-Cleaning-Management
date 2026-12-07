---
task: appliances-crud-ui
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: appliances-crud-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 steps 1-2; R2 step 5; R3 steps 3, 5; R4-R6 step 3; R7-R9 step 4; R10 step 3; T1-T12 map all ten |
| One logical increment; existing behavior keeps working | pass | read paths unchanged; `rename` only switches to `replaceRoom` (same result); specs already mock `post`, `patch`, `del` |
| Within the increment budget (files, lines, dependencies) | fail | own estimate: about 360-380 production lines plus about 35 translation lines in 7 files, against the plan's 300 (see C1) |
| Testable: essential tests mapped to requirements, commands given | pass | error cases for R6 (T8, T9), R8 (T11), R10 (T12); focus and keyboard left to task-testing, with the reason |
| Concise: under about 200 lines, snippets only for critical parts | pass | 176 lines; snippets only for the store actions and the form's submit |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (split trigger at 200 lines named), VUE-2/3, VUE-5, VUE-6 (44 px chips, items, buttons), VUE-7, TEST-5 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D63 (type as ID), D64 (count = room's chores by `appliance.type`, never `choreCount`; cascade only on the exact string), D65 (rename updates the chores' copies) |
| No over-engineering | pass | no new abstraction; `replaceRoom` removes a duplicate rather than adding a layer |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | verified: `parseAddApplianceBody` = `parseCreateRoomBody` (`api/src/validation/rooms.js:22`: `name` optional, `checkName` trimmed 1-60, `locale` in ro/en); `renameAppliance` and the 201 answer the full room (`db/households.js:277,302`); a `v-chip` bound to the menu's activator props is clickable and focusable (`tabindex` 0, `onKeydown`, because `useLink.isClickable` sees the click handler); `locales.spec.js` exists |
| Risks identified | pass | loading flash on add, teleported menu in jsdom, catalog key drift, Romanian plurals |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Size, Files, Steps 4-5 | The estimate is too low for the code it copies. `RoomFormDialog.vue` is 147 lines and `RoomDeleteDialog.vue` 103; the plan targets 125 and 85 for the same structure with more props. RoomView's +45 omits Prettier's one-attribute-per-line menu, chip, list items, button and two dialog tags. rooms-crud-ui made the same estimate (~270) and ended at 379. Measured this way, the increment is about 360-380 lines, over the budget's ~300 (`AGENTS.md`, Increment budget). The user chose to split. | Split the task: delete moves to a follow-up task (for example `appliance-delete-ui`: scope R7-R9, `ApplianceDeleteDialog`, `rooms.removeAppliance`, `chores.dropAppliance`, T3, T10, T11, the `delete.*` keys). The scope must change first, because it lists R7-R9 and the chip's Delete item (R2) (task-scoping owns `scope.md`). Then plan v2 covers add and rename only, with a Size section estimated from the measured reference files (form dialog about 145 lines, not 125). |

## Suggestions

- After the split, the chip menu has one item. The revised scope can keep the menu, so the follow-up only adds Delete, or open the rename dialog from the chip directly.
- `renameAppliance`: the API always returns the renamed appliance, so `?? name` never applies. Pass `trimmed` or the found name, not both.
- For the follow-up: `removeAppliance` reads `roomById(roomId).appliances` after the `await`. If the store was reset meanwhile, it throws after a successful delete. A `rooms.value.map(...)` update would do nothing instead.
- Step 5: the `selected` / `v-if="selected"` reasoning about unmount and dropped emits is correct. Keep it in the follow-up's plan.

## Decision

changes-requested. The user chose to split the task over budget (2026-12-07) rather than accept the overrun. Revise `scope.md` with task-scoping (move R7-R9 to a follow-up), then run task-planning for plan v2.
