---
task: appliances-write-api
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: appliances-write-api, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 → steps 1–5, T1–T9; T10 closes TD-rooms-write-api-F1; closes TD-rooms-chores-views-2 and -F1 |
| One logical increment; existing behavior keeps working | pass | `roomChores(..., ...fields)` with no fields still gives `.select()` (refs only) for `renameRoom` / `deleteRoom`; no existing route uses `:type`, so `router.param("type")` affects only the new routes |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: ~165 production lines in 5 files (`db/households.js` ~85, routes ~45, `build.js` ~20, `validation/rooms.js` ~5, `RoomView.vue` ~-5); no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | 1–2 tests per requirement; extra 403/404/cascade cases protect security or data; commands match `AGENTS.md` |
| Concise: under about 200 lines, snippets only for critical parts | pass | 199 lines; the `addAppliance` snippet is the critical transaction |
| Follows `docs/standards/` (rule IDs) | pass | DATA-5 (reads: household, room, chores, profile, then writes), DATA-8, API-3, API-4/API-5, SEC-5/SEC-9, JS-8, TEST-4, TEST-7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D44, D55, D59 (exact `cascade=true`), D60, D61; Step 7 hands the appliance delete rule to task-doc-updates |
| No over-engineering | pass | the parser aliases are one line each; helpers are private to the store |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | checked again against code: `createHouseholdStore` has closure-local `household` / `roomChores` (lines 30–37), so the helpers belong there; `buildChores` sets `appliance` to `null` for room chores, so the `!== null` filter keeps only the new appliance's chores; `readProfileInTransaction` and `toRoom` exist; `parseCreateRoomBody` / `parseRenameRoomBody` have the needed shapes |
| Risks identified | pass | `Location` without GET, deleted household → 404, concurrent array writes (transaction retry), transaction size |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

Round 1 had no required changes; v2 applies its four suggestions (S1–S4), each found in the stated step.

## Suggestions

- None.

## Decision

Approved: development can start.
