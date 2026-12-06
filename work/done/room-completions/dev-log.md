---
task: room-completions
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: room-completions

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Parser"

- Commit: `954d8b0` feat(completions): parse the room completion body
- Changes: `api/src/validation/completions.js`: `ROOM_STATUSES`, `MAX_ROOM_CHORES`, private `checkRoomChores`, exported `parseRoomCompletionBody` (through `collect`, `minutes` by `checkMinutes`); imports `ID_PATTERN`
- Decisions: none
- Tests: none in this commit; the parser is covered over HTTP by T7 (increment 4)
- Review focus: the `every` callback checks `typeof === "object"` and `!== null` before reading `entry.id`, so `[null]` and `["x"]` never throw; the duplicate check runs only after every entry is valid
- Deviation from the plan: none

## Increment 2: plan step "2. Split and build"

- Commit: `1956f92` feat(completions): split minutes and build a room's completions
- Changes: `api/src/completions.js`: exported `splitMinutes(total, weights)` (largest remainder, integer remainders) and `buildRoomCompletions(...)`; `api/test/room-completions.test.js`: created with the T4 unit test
- Decisions: `buildRoomCompletions` maps each chore's status and share by chore ID (`Map`), not by index, so the store's filtered `chores` list (R5) never pairs a chore with another entry's status
- Tests: T4: `splitMinutes` on (45,[10,20]), (2,[10×4]), (7,[10,20,30]), (5,[0,0]), (30,[]) gives the expected shares, each summing to the total
- Review focus: a done chore without `minutes` weighs 0; when all done weights are 0 the split is equal. With `minutes` given and no done chore, `splitMinutes` gets `[]` and the total is dropped
- Deviation from the plan: none

## Increment 3: plan step "3. Store"

- Commit: `04da742` feat(completions): store a room's completions in one transaction
- Changes: `api/src/db/households.js`: private `toStoredChore(id, data)`, now used by `createCompletion`; new `createRoomCompletions({ householdId, roomId, day, choreIds, build })`
- Decisions: `pending` (the chore snapshots not completed today) is passed to `build` and indexes `built`, so writes and returned chores pair by index (critique suggestion 1); the stats write is guarded by `sum > 0`, with a comment that it implies `built[0]` exists (critique suggestion 2). `updateChore` keeps its own inline conversion: its `stored` has no `id`, and the plan names only `createCompletion`
- Tests: none new; the existing `completions-api.test.js` (single POST and undo) passes with `toStoredChore`; the transaction is covered over HTTP in increment 4
- Review focus: every read (household, room, one `getAll` of chores then completions) comes before any write (DATA-5); a missing chore and a chore whose stored `room.id` differs both refuse the whole list before any write; `tx.create` on the completion ID still guards a parallel single POST
- Deviation from the plan: none

## Increment 4: plan step "4. Route"

- Commit: `639b980` feat(completions): add the room completion route
- Changes: `api/src/routes/households.js`: `POST /:householdId/rooms/:roomId/completions`; imports `buildRoomCompletions`, `parseRoomCompletionBody`; `api/test/room-completions.test.js`: helpers, a `seed` with the rooms `kitchen` and `bath`, T1–T3 and T5–T9
- Decisions: the route is placed after the appliance routes, before the chore routes, with the other room routes
- Tests: T1 two done chores without `minutes`: 201, no `Location`, IDs `<id>--<today>`, by the caller, 10 and 20 min, schedules moved, `skipped: []`, stats 30; T2 a skipped 7-day chore (with `minutes: 30` in the body): 0 min, `nextDueAt` +7, `lastDoneAt` kept, no stats document; T3 `minutes: 45` → 15 and 30, stats 45; T5 a chore done by the single POST is skipped, the other gets all 30 min, the first completion unchanged; a second room POST → 200 with empty lists, stats 40; T6 the single DELETE undoes a room completion (schedule and minutes restored); T7 seven invalid bodies → 400 on `fields.chores` / `fields.minutes`, nothing written; T8 a chore whose ID prefix says kitchen but stored room is bath, a mixed list and an unknown ID → 400, nothing written; a moved chore `bath--y` → 201; T9 unknown room 404, no token 401, outsider 403, nothing written
- Review focus: `now()` is called once (`at`) and used for `day`, every `doneAt` and `withDue`; the 404 for an unknown room comes from the transaction, after the body is parsed; the 400 message echoes chore IDs that already passed `ID_PATTERN`
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 134 passed, 0 failed |
| lint: `npm --prefix api run lint` | no problems |

The web part is unchanged, so its build, test and lint commands were not run.

Size: `git diff --stat main -- api/src` gives 252 insertions and 8 deletions in 4 files, above the plan's estimate of about 170 (mostly Prettier line breaks and comments), within the budget of about 300 lines and 10 files.

## Notes for testing

- Start the emulators and the API (`npm --prefix api run dev` with the emulator hosts set), seed the demo household, and sign in as a member to get a token.
- `POST /api/households/<householdId>/rooms/<roomId>/completions` with `{ "chores": [{ "id": "<choreId>", "status": "done" }], "minutes": 30 }`; the chore IDs must be chores whose stored `room.id` is that room.
- The day is always today in the household's time zone; a chore already completed today is listed in `skipped`. Each completion is undone with the existing `DELETE /api/households/<householdId>/chores/<choreId>/completions/<completionId>`.
- No web UI in this task.
