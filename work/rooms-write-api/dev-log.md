---
task: rooms-write-api
artifact: dev-log
plan_version: 3
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: rooms-write-api

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `build.js`: `scheduleChores` and `buildNewRoom`"

- Commit: `5bccbba` refactor(catalog): extract scheduleChores and add buildNewRoom
- Changes: `api/src/catalog/build.js`: the group-size and slot loops move unchanged into exported `scheduleChores(built, today, timeZone)`; `buildNewHousehold` calls it; new `buildNewRoom` as in the plan
- Decisions: none
- Tests: none new; `catalog-build.test.js` and `households-write.test.js` prove `buildNewHousehold` output is unchanged (60/60 pass)
- Review focus: the extraction is a pure move (`timezone` → `timeZone` parameter name only)
- Deviation from the plan: none

## Increment 2: plan step "2. Validation"

- Commit: `adad8c6` feat(validation): add room body parsers
- Changes: `api/src/validation/households.js`: export `checkName`, `collect`; new exported `checkLocale`, used by `parseCreateBody`; `api/src/validation/rooms.js`: `parseCreateRoomBody`, `parseRenameRoomBody`
- Decisions: optional `name` on POST uses `{}` for `undefined`, the same idiom as `parsePatchBody`
- Tests: covered by T3 (increment 5); existing locale case in `households-write.test.js` still passes
- Review focus: unknown fields are dropped because only destructured fields reach `collect` (API-5)
- Deviation from the plan: none

## Increment 3: plan steps "3. Storage: `createRoom`" and "4. Storage: `renameRoom` and `deleteRoom`"

- Commit: `e32a686` feat(households): add room create, rename and delete storage
- Changes: `api/src/db/households.js`: `MAX_ROOMS = 30` (exported); private `roomChores`; `createRoom`, `renameRoom`, `deleteRoom`; `toRoom(id, data)`, its callers updated
- Decisions: none beyond the plan
- Tests: covered by T1–T8 (increment 5); 60/60 existing pass
- Review focus: every transaction reads before it writes (DATA-5); `deleteRoom` decides on the `room.id` query, never `choreCount`; `createRoom` passes `profile` `null` without a profile
- Deviation from the plan: steps 3 and 4 share one commit (same file, written together); `roomChores` includes `.select()` itself instead of each call site adding it; same queries, no impact

## Increment 4: plan step "5. Routes"

- Commit: `be0913c` feat(households): add room create, rename and delete routes
- Changes: `api/src/routes/households.js`: `ROOM_TYPES`, `ROOM_CONFLICTS`; `router.param("roomId")` (404 unless `ID_PATTERN`); POST, PATCH, DELETE room routes; GET room loses its inline check; TD-households-write-api-F2 fixed (`name: userName`)
- Decisions: none
- Tests: T1–T8 (increment 5); `households.test.js` `a%2Fb` → 404 still passes through the param handler
- Review focus: param handler order (household 404/403 before room 404); `cascade` only for the exact string `"true"`; 204 ends with no body
- Deviation from the plan: none

## Increment 5: plan step "6. Tests and checks"

- Commit: `79a201a` test(households): cover room create, rename and delete
- Changes: `api/test/rooms-write.test.js`: T1–T8, each test on its own seeded household
- Decisions: T6 also sends `type: "kitchen"` in the PATCH body and checks it is ignored; T8 also checks `?cascade=yes` and a repeated `cascade` answer 409
- Tests: T1 member POST kitchen (en): 201, `Location`, body, chores = catalog kitchen keys, English titles, `room` copy, `lastDoneAt: null`; T2 bathroom with name and profile locale: trimmed name, Romanian titles, first due days 0/1 (3-day), 0/2/4 (7-day), 0 (90-day) despite an existing bathroom chore; T3 four 400s with the field, rooms unchanged; T4 30 rooms → 409, still 30 rooms, no chores; T5 401, 403 (nothing written), 404 household, 404 unknown and `a.b` room on PATCH and DELETE; T6 rename updates own chores only; T7 stale `choreCount: 3` → 204, then GET 404; T8 409, nothing changed, cascade 204, other room's chore and the completion stay
- Review focus: T2's expected offsets follow `floor(slot * everyDays / groupSize)`
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 68 passed, 0 failed |
| lint: `npm --prefix api run lint` | no problems |

## Notes for testing

- Start the emulators and the API as in `README.md`; any member (not only the owner) can POST, PATCH and DELETE rooms.
- `DELETE …/rooms/:roomId` on a room with chores answers 409; add `?cascade=true` to delete the room and its chores. Completions are never touched.
- A household caps at 30 rooms; new rooms have no appliances (appliances-write-api).
