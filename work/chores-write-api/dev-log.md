---
task: chores-write-api
artifact: dev-log
plan_version: 4
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: chores-write-api

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `recurrence.js`"

- Commit: `969494e` feat(chores): add the one-off recurrence type
- Changes: `api/src/recurrence.js`: `nextDueAt` returns `null` for `type: "once"`, before the unknown-type throw; comment updated. `api/test/recurrence.test.js`: one test
- Decisions: none
- Tests: T10 `nextDueAt({ type: "once" }, …)` is `null`
- Review focus: none
- Deviation from the plan: none

## Increment 2: plan step "2. Body parser in `validation/chores.js`"

- Commit: `83b7124` feat(chores): validate the body of a new chore
- Changes: `api/src/validation/chores.js` (new): `parseCreateChoreBody` with `checkTitle`, `checkRoomId`, `checkRecurrence`, `checkInteger`, `checkChoice`, `checkAssignee`, `checkDueOn`; `api/test/chores-validation.test.js` (new)
- Decisions: `checkChoice` builds its message with `choices.map(String)`, so the accepted `null` shows as "null" instead of an empty item. `assignee: null` and absent both give `null`. A `once` recurrence keeps only `type` (extra keys dropped)
- Tests: T8 `fixed` with `FREQ=WEEKLY;BYDAY=MO` and `elastic` with `everyDays: 0` → only `fields.recurrence`, with the placeholder message for `fixed`; T9 `dueOn` yesterday, `2026-02-30`, `2026-13-01` → only `fields.dueOn`; `assignee` `"constructor"` and an unknown uid → only `fields.assignee`; today and a member are accepted
- Review focus: `checkDueOn` order (pattern, NaN, round trip, range), so `addDays` never gets an invalid day (would throw a `RangeError`, a 500); `Object.hasOwn` for the assignee; `TODO(TD-chores-write-api-1)`
- Deviation from the plan: none

## Increment 3: plan step "3. `buildNewChore` in `catalog/build.js`"

- Commit: `9b03485` feat(chores): build a custom chore with its first due day
- Changes: `api/src/catalog/build.js`: `buildNewChore({ input, room, appliance, timezone, today })`
- Decisions: the fields are picked one by one in the catalog order instead of spread, so nothing beyond the parsed fields can reach the document and `dueOn` is never stored
- Tests: none in this commit; covered by T1–T3 (increment 5)
- Review focus: `nextDueAt` = `startOfDay(dueOn ?? today, timezone)`; no `firstDueAt` call (would give NaN for `once`)
- Deviation from the plan: explicit pick instead of a spread (same output)

## Increment 4: plan step "4. Store: `MAX_CHORES`, `createChore`, `deleteChore`"

- Commit: `e1d1066` feat(chores): store chore create and delete with a household chore cap
- Changes: `api/src/db/households.js`: `MAX_CHORES = 400` and the new `MAX_ROOMS` comment; private `choreCap`; `createChore`; `deleteChore`; `createRoom` and `addAppliance` read `choreCap` with their other reads and return `{ conflict: "choreLimit" }` after `build` when the new chores (`chores.length`, `added.length`) would pass the cap
- Decisions: `deleteChore` reuses `readRoom` for the room and its chore query; a chore without `room.id`, or whose room is gone, is deleted without a room update (`tx.update` on a missing document throws)
- Tests: none in this commit (the store is tested through HTTP, increment 5); the existing 79 tests pass
- Review focus: every read before the first write in all four transactions (DATA-5); `choreCount` from the query: `+ 1` on create, `- 1` on delete because the query is read before the delete; the cap check `size + 1 > MAX_CHORES` on a `limit(MAX_CHORES)` query
- Deviation from the plan: none

## Increment 5: plan step "5. Routes"

- Commit: `a1de395` feat(chores): add chore create and delete routes
- Changes: `api/src/routes/households.js`: imports; `CHORE_LIMIT`, `choreLimit` in `ROOM_CONFLICTS` and `APPLIANCE_CONFLICTS`, `ACTIONS`, `REFERENCE_ERRORS`; `withDue` (GET chores now uses it); `router.param("choreId")`; `POST /:householdId/chores`; `DELETE /:householdId/chores/:choreId`. `api/test/chores-write.test.js` (new)
- Decisions: the 201 body's `due` uses the time zone from `requireMember`, as the parser's `today` (the plan's Risks accept a one-day shift during a parallel zone change); `build` names the transaction's zone `zone` to avoid shadowing
- Tests: T1 defaults, trimmed title, `Location`, `due: "today"`, listed by `?roomId=`, `choreCount` = listed chores (2); T2 fridge chore copies the stored room and appliance names, member `assignee`, `dueOn` +3 days → `nextDueAt` = that local midnight, `due: "upcoming"`; T3 `once` stored as `{ type: "once" }` (an extra `everyDays` dropped), due today; T4 `{ title: "", minutes: 0 }` → `minutes`, `recurrence`, `roomId`, `title`; unknown `roomId` → `fields.roomId`; fridge in a kitchen without one → `fields.applianceType`; chores and `choreCount` unchanged; T5 DELETE → 204, gone, completion kept, `choreCount` 1; unknown and `bad.id` → 404 "Chore not found"; T6 400 seeded chores → chore, room (`kitchen`) and appliance (`fridge`) POST answer 409 with the cap message, 400 chores and the room unchanged; T7 no token → 401, outsider POST and DELETE → 403, nothing changed
- Review focus: the order 401 → 404 → 403 → 400 (param handlers before the body parser); a `missing` reference answers 400 with `fields`, not 404; `today` recomputed inside `build` with the transaction's zone
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 86 passed, 0 failed |
| lint: `npm --prefix api run lint` | no problems |

The web part is unchanged, so its build, tests and lint were not rerun.

## Notes for testing

- Size: 316 insertions and 15 deletions of production code in 5 files (`git diff --stat 9b56a10 HEAD -- api/src`), against the plan's ~310; no new dependency.
- Start the emulators (`npm --prefix api run emulators`) and the API, get a token with `npm --prefix api run token`, then `curl -X POST -H "Authorization: Bearer <token>" -H "Content-Type: application/json" -d '{"title":"Water the plants","roomId":"<roomId>","recurrence":{"type":"elastic","everyDays":7}}' http://localhost:3000/api/households/<id>/chores`.
- A `fixed` recurrence answers 400 by design (TD-chores-write-api-1): the `fixed` parts of R4 and R6 and all of R5 in `scope.md` moved to `chores-fixed-rules`; test them as this placeholder.
- The 409 cap of R10 needs a household with 400 chores; T6 seeds one in a single batch.
