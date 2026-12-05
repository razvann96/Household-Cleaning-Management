---
task: appliances-write-api
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: appliances-write-api

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `build.js`: `buildNewAppliance`"

- Commit: `6df9d7c` feat(catalog): add buildNewAppliance
- Changes: `api/src/catalog/build.js`: new `buildNewAppliance` as in the plan; `buildNewRoom` comment updated
- Decisions: a one-line comment says why the `appliance !== null` filter keeps only the new chores
- Tests: covered by T1, T2 (increment 6); 68/68 existing pass
- Review focus: `scheduleChores` gets only the appliance's chores, so D55 staggering ignores the room's existing chores
- Deviation from the plan: none

## Increment 2: plan step "2. Validation"

- Commit: `e8a8bdc` feat(validation): add appliance body parsers
- Changes: `api/src/validation/rooms.js`: `parseAddApplianceBody`, `parseRenameApplianceBody` as aliases; header comment
- Decisions: none
- Tests: covered by T7 (increment 6); only lint run for this commit (two unused exports, no behavior change)
- Review focus: none
- Deviation from the plan: none

## Increment 3: plan step "3. Storage"

- Commit: `97d4987` feat(households): add appliance add, rename and delete storage
- Changes: `api/src/db/households.js`: `roomChores(..., ...fields)`; private `readRoom`, `ofType` inside `createHouseholdStore`; `addAppliance`, `renameAppliance`, `deleteAppliance`
- Decisions: `renameAppliance` and `deleteAppliance` check the room's `appliances` array for the type (→ `missing: "appliance"`) before looking at chores
- Tests: covered by T1–T8 (increment 6); 68/68 existing pass (`renameRoom` / `deleteRoom` still call `roomChores` without fields, refs only)
- Review focus: all reads before writes (DATA-5): household, room, chores, profile in `addAppliance`; `choreCount` always from the chore query; orphan-chore guard in `addAppliance` (no test, critique round 1)
- Deviation from the plan: none

## Increment 4: plan step "4. Routes"

- Commit: `bf4a9ea` feat(households): add appliance add, rename and delete routes
- Changes: `api/src/routes/households.js`: `APPLIANCE_TYPES`, `APPLIANCE_CONFLICTS`, `NOT_FOUND`; `router.param("type")`; POST, PATCH, DELETE appliance routes
- Decisions: the `type` param handler uses `NOT_FOUND.appliance`; the room routes keep their inline "Room not found" strings (untouched)
- Tests: T1–T8 (increment 6)
- Review focus: param order householdId → roomId → type, so `/appliances/robot` with an invalid body answers 404 (T8); `cascade` only for the exact string `"true"`; 404 message chosen by `result.missing`
- Deviation from the plan: none

## Increment 5: plan step "5. `RoomView.vue`"

- Commit: `8960f1f` feat(rooms): read appliances only as { type, name } in RoomView
- Changes: `web/src/views/RoomView.vue`: `applianceLabel({ type, name })`, `:key="appliance.type"`; `web/src/views/__tests__/RoomView.spec.js`: fixture and assertions (T9)
- Decisions: T9 is in this commit, not with the API tests, so the web tests pass after it (GIT-3); it checks the chip texts with `toContain`, since the due badge is also a `v-chip`
- Tests: T9 `[{ type: "fridge", name: "" }, { type: "oven", name: "Old oven" }]` shows "Fridge" (catalog name) and "Old oven"
- Review focus: a non-object appliance would now throw; the stored shape is `{ type, name }` everywhere (`buildRooms`, seed, this task)
- Deviation from the plan: T9 moved from step 6 to step 5 (same files, commit order only)

## Increment 6: plan step "6. Tests"

- Commit: `ce862f6` test(households): cover appliance add, rename and delete
- Changes: `api/test/appliances-write.test.js`: T1–T8, each on its own seeded household; `api/test/rooms-write.test.js`: T10
- Decisions: T4 seeds an oven next to the fridge to check the other array entries are kept; T6 checks a fridge in a second room and a completion survive the cascade; T7's POST cases use `oven`, a type the room does not have, so only validation can refuse them
- Tests: T1 en POST: 201, `Location`, body, `choreCount` = listed chores, fridge chore IDs, `appliance`/`room` copies, English titles, `lastDoneAt: null`; T2 trimmed name, Romanian titles, both fridge chores due today, seeded 30-day room chore still due in 5 days; T3 409, room and chores unchanged; T4 rename updates this room's fridge chores only, oven kept, `choreCount` 3; T5 oven without chores, stored `choreCount` 5 → 204, room `{ appliances: [], choreCount: 1 }`; T6 three 409 queries, then cascade 204, oven kept, `choreCount` 1, second room's chore and completion kept; T7 four 400s with the field, nothing written; T8 401, 403 (nothing written), 404 household, 404 "Room not found" ×3, 404 "Appliance not found" ×4 (missing fridge, `robot` with `{}`); T10 `choreCount` equals the listed chores (TD-rooms-write-api-F1)
- Review focus: T2's expectation: alone in its interval group, each new chore gets offset 0
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 76 passed, 0 failed |
| test: `npm --prefix web run test:unit -- --run` | 71 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built |

Size: 270 changed production lines in 5 files (`git diff --stat`, without the spec); above the plan's ~160 estimate because of prettier line wrapping, still within the 300-line budget.

## Notes for testing

- Start the emulators and the API as in `README.md`; any member can POST, PATCH and DELETE appliances under `/api/households/:householdId/rooms/:roomId/appliances`.
- An appliance is its catalog type (`fridge`, `oven`, …), one per room; POST of a type the room has answers 409.
- `DELETE …/appliances/:type` answers 409 while the room has chores of that type; `?cascade=true` deletes them. Completions are never touched.
- The Room page (`/rooms/:roomId`) shows each appliance's name, or the catalog name when it is empty; no web UI for appliance writes yet (`rooms-crud-ui`).
