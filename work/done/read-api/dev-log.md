---
task: read-api
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: read-api

## Increment 1: plan step 1, day-boundary helper

- Commit: `551dcb9` feat(read-api): add day-boundary helper for due states
- Changes: `api/src/dates.js`: `dayKey` and `dueState`, as in the plan; `api/test/dates.test.js`: T1
- Decisions: braces added to the `if` statements (the `curly` lint rule)
- Tests: T1 checks `dayKey` in Auckland vs UTC and `dueState` for overdue, today, upcoming and `null` around local midnight
- Review focus: the day boundaries
- Deviation from the plan: none

## Increment 2: plan step 2, storage module

- Commit: `a4493b8` feat(read-api): add household store with room and chore reads
- Changes: `api/src/db/households.js`: `getHousehold` (explicit pick, no `memberIds`), `listRooms`, `getRoom`, `listChores` (ISO dates, in-memory sort, never-due last)
- Decisions: chores are returned as stored plus `id`, with only the two dates converted; `toRoom` and `toChore` are small helpers
- Tests: none of its own; covered through the routes in increment 3 (T2–T6)
- Review focus: `byNextDueAt` ordering; `getDb` called inside methods
- Deviation from the plan: none

## Increment 3: plan steps 3 and 4, router and mount

- Commit: `508dcbf` feat(read-api): add read routes for households, rooms and chores
- Changes: `api/src/routes/households.js`: five routes, `router.param` id allow-list, `due` and `roomId` filters, `TODO(TD-read-api-1)`; `api/src/app.js`: options `householdStore` and `now`, router mounted before `notFound`; `api/test/households.test.js`: T2–T8
- Decisions: steps 3 and 4 are one commit, since the router is testable only once mounted; T7 is one table-driven test (critique suggestion); `due` is validated with `DUE_VALUES.includes(due)`, so an array or an empty string gives 400
- Tests: T2 household without `memberIds`; T3 rooms and one room; T4 chore order and ISO dates; T5 `roomId`; T6 `due` in `Pacific/Auckland` with a fixed clock; T7 404 and 400 cases including `%2F`; T8 fake store without a Firestore project
- Review focus: the 404 before any read for a bad id (SEC-9); `router.param` rejecting async; the `due` validation
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 31 passed, 0 failed |
| lint: `npm --prefix api run lint` | no problems |

## Notes for testing

- The emulator tests need Java 21 on `PATH`; on this machine: `C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot\bin`.
- No web change; the web commands were not run.
- To try the routes by hand, start the emulators and the API, write a `households/{id}` document with `rooms` and `chores`, then `GET /api/households/<id>/chores?due=today`.
