---
task: appliances-write-api
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: appliances-write-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 map to steps 1–5 and T1–T9; closes TD-rooms-chores-views-2, -F1 and TD-rooms-write-api-F1 (T10) |
| One logical increment; existing behavior keeps working | pass | `roomChores` keeps its refs-only default for `renameRoom` / `deleteRoom`; `RoomsView.vue` reads only `appliances.length`; the `RoomView.spec.js` fixture change follows R9 (TEST-7) |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: ~170 production lines in 5 files (`db/households.js` ~90, routes ~50, `build.js` ~20, `validation/rooms.js` ~5, `RoomView.vue` ~-5); no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | one or two tests per requirement; extra 404/403/cascade cases protect security or data (TEST-3); commands match `AGENTS.md` |
| Concise: under about 200 lines, snippets only for critical parts | pass | 189 lines; the `addAppliance` snippet is near-complete but it is the critical transaction |
| Follows `docs/standards/` (rule IDs) | pass | DATA-5 (reads first: household, room, chores, profile, then writes), DATA-8 (`appliance.name` copies), API-3 (201 + `Location`, 204, 409), API-4/API-5 (`fields`), SEC-5/SEC-9 (`router.param` order and allow-list), JS-8 (`now` passed in), TEST-4 (own uids and IDs) |
| Consistent with `docs/ARCHITECTURE.md` | pass | D44 order, D55 stagger among new chores only, D59 exact `cascade=true`, D60 any member, D61 completions untouched |
| No over-engineering | pass | no new layer or option; the parser aliases are one line each |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | checked against code: `buildChores` filters by `appliance.type` and gives IDs `<roomId>--<choreKey>`; fridge chores are 30 and 90 days, so both are due today (T2 holds); `checkName` trims; `catalog.appliances[].id` exists; `select("appliance")` with `?.type` copes with chores that have no `appliance` field (the `rooms-write.test.js` seeds) |
| Risks identified | pass | `Location` without GET, concurrent array writes (transaction retry: a second parallel fridge POST gets 409), transaction size |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

## Suggestions

- `readRoom` and `ofType` use the closure-local `household` and `roomChores`, so define them inside `createHouseholdStore`, next to `roomChores`, not at module level.
- The "never overwrite an existing chore" guard in `addAppliance` can only trigger on an orphan chore (an appliance chore whose appliance is gone); keep its comment saying so, and do not add a test for it.
- Name the route constant `NOT_FOUND` (or `APPLIANCE_MISSING`) rather than the generic `MISSING`, since `ROOM_CONFLICTS` / `APPLIANCE_CONFLICTS` set the naming pattern.
- For task-doc-updates: DATA-8 asks that each entity's delete choice be recorded in `docs/ARCHITECTURE.md`; the appliance rule (409 unless `?cascade=true`, query by `appliance.type`) needs a decision row or an extension of D59.

## Decision

Approved: development can start.
