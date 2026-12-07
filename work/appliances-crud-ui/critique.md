---
task: appliances-crud-ui
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: appliances-crud-ui, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 steps 1-2 (T1, T2); R2 step 4 (T3); R3 steps 3-4 (T4, T5); R4 steps 2-3 (T1, T4); R5 (T2, T6); R6 (T7, T8); R7 (T9) |
| One logical increment; existing behavior keeps working | pass | read paths unchanged; `rename` switches to `replaceRoom` with the same result; the room dialogs stay where they are |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: dialog about 150 (`RoomFormDialog.vue` is 147, measured), RoomView +60-70 (Prettier-formatted `v-menu`/chip/list item about 19, button 9, dialog tag 7, script about 20, style 5), stores about 30: about 250 lines in 4 code files plus 2 locale files; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | error cases for R6 (T7, T8) and R7 (T9); keyboard and 360 px left to task-testing |
| Concise: under about 200 lines, snippets only for critical parts | pass | 169 lines; snippets only for the store actions and `submit` |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (split trigger at 200 lines named), VUE-2/3, VUE-5 (keys in ro and en), VUE-6 (44 px chip, item, buttons), VUE-7, TEST-5 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D63 (type as ID, in the PATCH path), D65 (add creates catalog chores, hence the reload; rename updates the chores' copies) |
| No over-engineering | pass | one dialog, one helper that removes a duplicate; the one-item menu is the scope's chosen option |
| Placeholders recorded, with what removes them | pass | none needed; Delete comes with appliance-delete-ui |
| Snippets correct and secure | pass | verified: `post`/`patch` imported in `stores/rooms.js:3`; POST 201 and PATCH 200 answer the room (`api/src/routes/households.js:268-330`); `chores.load()` never rejects (`stores/chores.js:18-36`); 15 catalog appliance keys, none colliding with the `appliance-type/name/save` test IDs; `RoomView.spec.js` fixture has fridge "" and oven "Old oven"; `inBody` and the `VSelect` pattern exist; the dialog inside `<template v-if="room">` survives the loading branch because `room` stays defined during `chores.load()` |
| Risks identified | pass | loading flash and failed reload after an add, teleported menu in jsdom, catalog key drift |

## Required changes

None.

## Suggestions

- Step 4 says "T5 checks the dialog is closed after an add"; that check is in T4. Fix the reference when convenient.
- T1 and T4: `chores.load()` sends two GETs (`/chores` and `/households/:id`) in `Promise.all`; the `get` mock must answer both on the reload, or the page ends in its error branch.
- `RoomView.spec.js` imports `del, get, patch` but not `post` (line 10); add it for T4 and T9.

## Decision

approved. Round 1's C1 is resolved: delete moved to appliance-delete-ui (scope v2), and the size is rebuilt from the measured files at about 250 lines. Development can start.
