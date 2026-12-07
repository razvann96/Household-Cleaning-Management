---
task: appliance-delete-ui
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: appliance-delete-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Step 1–2/T1; R2 Step 5/T2; R3–R4 Step 4/T3; R5 T4; R6 T5; R7 Step 6/T6 |
| One logical increment; existing behavior keeps working | pass | room dialog untouched; the form dialog only changes the source of `typeItems` |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 7 production files, ~140–160 lines (dialog ~100 from `RoomDeleteDialog.vue` minus router/`deleting`), no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | one test per requirement, error tests for R5/R6 (TEST-3); jsdom focus fallback stated |
| Concise: under about 200 lines, snippets only for critical parts | pass | 185 lines; snippets only for the store actions and `confirm()` |
| Follows `docs/standards/` (rule IDs) | pass | VUE-2 store updates, VUE-3 `del` from `http.js`, VUE-5 keys in ro/en, VUE-6 44 px, TEST-5 mocked `http.js` |
| Consistent with `docs/ARCHITECTURE.md` | pass | D64 cascade only as `?cascade=true`; same flow as D87 |
| No over-engineering | pass | no shared dialog (scope decision); no extra options |
| Placeholders recorded, with what removes them | pass | none; resolves TD-appliances-crud-ui-F1 |
| Snippets correct and secure | pass | checked against `rooms.js`, `chores.js`, `RoomDeleteDialog.vue`; `type` is a catalog key, as in `renameAppliance`; T1 fixtures (`c1` kitchen fridge, `c2` room `b`, `c3` `appliance: null`, `OTHER` with a fridge) exist in `rooms.spec.js` |
| Risks identified | pass | duplication, `null` appliance, fade frame, failed reload, stale `toDelete` |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | — | — |

## Suggestions

- T6: the existing add test in `RoomView.spec.js` (~line 290) already counts chores loads; extending it with a held second chores GET may be shorter than a new test.
- T3: "the add dialog's items contain `fridge`" can be checked through `ApplianceFormDialog`'s `types` prop (or the snapshot after opening) instead of opening the `v-select` menu in jsdom.
- The new Romanian `rooms.appliances.delete.*` plural keys share TD-rooms-chores-views-F2 (no "de" for 20+); task-doc-updates can add them to that entry's location.

## Decision

Approved: development can start.
