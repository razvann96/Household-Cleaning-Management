---
task: rooms-crud-ui
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: rooms-crud-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 steps 1–3; R2 step 4/7; R3 step 7 (chores reload from RoomView `onMounted`, existing test covers the listing); R4–R5 step 4/6; R6–R8 steps 5–6; R9 step 4 |
| One logical increment; existing behavior keeps working | pass | read paths unchanged; view specs only extend the `http.js` mock (TEST-7) |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 7 code files, about 270–290 lines (two dialogs about 100 + 85 with templates); tight but under 300; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T12 map R1–R9; error cases for R5 (T7, T10), R7 (T12), R9 (T8); R6 focus left to manual check, with the reason |
| Concise: under about 200 lines, snippets only for critical parts | pass | 217 lines, slightly over; snippets limited to store actions and the two submit handlers |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (RoomView about 115 lines, dialogs split out), VUE-2/3 (writes through the store and `http.js`), VUE-5, VUE-6 (44 px), VUE-7, TEST-5, TEST-7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | same store / client layering; routes match `api/src/routes/households.js:188-265` |
| No over-engineering | pass | no extra abstraction; dialogs are the scope's chosen option |
| Placeholders recorded, with what removes them | pass | none needed; appliances follow in `appliances-crud-ui` |
| Snippets correct and secure | pass | verified: `checkName` 1–60 trimmed (`validation/households.js:4,26`); `renameRoom` returns `toRoom` with appliances (`db/households.js:193`); cascade only on the exact string `"true"`; `ApiError.fields` defaults to `{}`; 204 reads as `null`; catalog `en.json` has `catalog.roomTypes` |
| Risks identified | pass | dialog unmount on delete, teleport in jsdom, plurals, key drift |

## Required changes

None.

## Suggestions

- Step 4: picking a type overwrites a name the user already typed. Consider prefilling only when the name is empty or still equals the previous type's title.
- Step 5 / R8: the delete dialog is unmounted by `v-if="room"` while open. In task-testing, check that no scrim or scroll lock remains on `/rooms` after a delete.
- Context cites `validation/rooms.js` for `checkName`; it is defined in `validation/households.js` (Step 4 already says so).

## Decision

approved: development can start.
