---
task: chores-edit-api
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: chores-edit-api

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Validation (R2, R3, R9)"

- Commit: `d20b611` feat(chores): validate a chore patch body without defaults
- Changes: `api/src/validation/chores.js`: the POST check map moved into private `choreChecks`; `parseCreateChoreBody` is now `collect(choreChecks(...))`; `checkFixedRule` exported; new `PATCHABLE` and `parsePatchChoreBody`
- Decisions: `parseCreateChoreBody` takes `context` whole and passes it on, instead of destructuring it twice
- Tests: T1 in `chores-validation.test.js`, as two tests: `{ minutes: 30 }` gives exactly `{ minutes: 30 }`; explicit nulls for `assignee` and `applianceType` are kept; `{ title: "", effort: 9 }` names exactly both; `{}`, `undefined` and `{ nextDueAt, lastDoneAt }` give `fields.body`
- Review focus: the `!== undefined` filter, so an absent field never takes a POST default, while an explicit `null` is still checked (invalid for title, minutes…)
- Deviation from the plan: none

## Increment 2: plan step "2. Scheduling: buildChoreChanges (R4, R5)"

- Commit: `144a15a` feat(chores): work out the schedule of a chore patch
- Changes: `api/src/catalog/build.js`: `sameRule`, exported `buildChoreChanges` and private `fromHistory`, as in the plan; imports `checkFixedRule`
- Decisions: the local is named `next` so it does not shadow the imported `nextDueAt` function. Critique S1 (move `checkFixedRule` to `recurrence.js`) not applied: the plan's import has no cycle, and the move would touch a third module
- Tests: none in this commit; the function is reached only through the route, so T4 and T5 (increment 5) cover it
- Review focus: the four branches (no dueOn and same/absent recurrence; new recurrence from history; dueOn on a non-fixed chore; dueOn on a fixed chore, new or stored rule); `sameRule` ignores `since`
- Deviation from the plan: none

## Increment 3: plan step "3. Storage: updateChore (R1, R6, R7)"

- Commit: `4a0ba38` feat(chores): update a chore and move it between rooms in one transaction
- Changes: `api/src/db/households.js`: `toIso` accepts a Timestamp, a Date or null; `toDate` helper; `updateChore`; private `placeOf` (the place table); `toChore` delegates to the new `toChoreRecord(id, data)`
- Decisions: critique S2 applied: the place table is `placeOf({ target, roomId, applianceType, moving })` → `{ place }` or `{ missing }`. Critique S3 applied: the target room is read only when there is an ID (`targetId = roomId ?? (applianceType ? fromId : undefined)`), so an orphan chore with `applianceType` answers `missing: "applianceType"`, not 500. When `roomId` is the current room, the `room` copy is rewritten with the current name (harmless, no count change)
- Tests: none in this commit; T2, T3, T6 (increment 5) cover it
- Review focus: every read before any write (household, chore, target room, source room); at most two room reads, and none when the place does not change; `tx.update` skipped on `{}`; the counts (`target.chores` does not yet hold the chore, `from.chores` does); the orphan path (no source room update)
- Deviation from the plan: none

## Increment 4: plan step "4. Storage: addAppliance never overwrites (R8)"

- Commit: `d56b14f` fix(appliances): never overwrite a catalog chore moved to another room
- Changes: `api/src/db/households.js`: in `addAppliance`, after the cap check, `tx.getAll` of the built IDs not in this room (skipped when none); a taken ID gets `choresRef.doc()`; comment states the rule
- Decisions: none
- Tests: T9 in `appliances-write.test.js`: a `kitchen--fridge-wipe-shelves` chore stored in the bathroom, with a `lastDoneAt`; POST fridge to the kitchen leaves its document identical, gives the kitchen two fridge chores (one auto-ID, with the catalog title) and a `choreCount` equal to the listed chores
- Review focus: `getAll` is a read, placed before the first write (`tx.update` of the room); index alignment between `added` and `taken`
- Deviation from the plan: none

## Increment 5: plan step "5. Route (R1, R3, R9, R10)"

- Commit: `c730461` feat(chores): add PATCH /api/households/:householdId/chores/:choreId
- Changes: `api/src/routes/households.js`: the PATCH route, mapping `null` → 404 household, `missing: "chore"` → 404, other `missing` → 400 via `REFERENCE_ERRORS`, `fields` → 400, `chore` → 200 `withDue`
- Decisions: none
- Tests: in `chores-write.test.js`: T2 (only `minutes` changes, `nextDueAt` in the body ignored, response equals the listed chore); T3 (`{ title: "", effort: 9 }` names both, `{}` names `body`, list unchanged); T4 (Monday rule + Wednesday `dueOn` → `since` and `nextDueAt` 2026-12-14; elastic `dueOn` → that midnight; past `dueOn` → 400); T5 (elastic done 10 days ago, 30 → 7 → overdue; rule `BYDAY=TU` → 2026-12-08; the stored rule resent with a client `since` keeps a postponed `nextDueAt` and the stored `since`); T6 (unknown `roomId` and an appliance the target lacks → 400, nothing written; move keeps the ID, copies the room, drops the appliance, counts 1/2 equal the lists; orphan move recounts only the target); T7 (non-member `assignee` → 400; unknown and malformed `choreId` → 404); T8 (401, 403, list unchanged)
- Review focus: validation before any read (API-5); `today` computed in the route and again in the transaction, as for POST
- Deviation from the plan: none

## Increment 6: tests compare patched chores with the stored list

- Commit: `dde4eb8` test(chores): compare patched chores with the stored list
- Changes: `api/test/chores-write.test.js`: after the fixed `dueOn` PATCH (T4), the elastic and `BYDAY=TU` PATCHes (T5) and the move (T6), the response must deep-equal the chore as `GET …/chores` lists it
- Decisions: `updateChore` builds its response in memory, so T4–T6 checked only that response; the plan's Risks section expects the response to be compared with the list (stored Timestamps next to new Dates)
- Tests: T4, T5, T6 strengthened; no production change
- Review focus: none
- Deviation from the plan: none (completes what the plan's Risks section said T5 checks)

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 103 passed, 0 failed; web 71 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

## Notes for testing

- Production code: 278 changed lines in 4 files, no new dependency.
- Start the emulators (`npm --prefix api run emulators`), `npm --prefix api run dev`, get a token with `npm --prefix api run token`, then `PATCH /api/households/<id>/chores/<choreId>` with a JSON body of any patchable fields.
- Rules worth trying by hand: `dueOn` on a fixed chore (moves `since`); a new elastic `everyDays` on a chore with `lastDoneAt` (may become overdue); `roomId` without `applianceType` (drops the appliance); the same recurrence resent (no change).
- A catalog chore moved out of its room keeps its `<roomId>--<key>` ID; re-adding that appliance to the old room creates the new chore with an auto-ID.
