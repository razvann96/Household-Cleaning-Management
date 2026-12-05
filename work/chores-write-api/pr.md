---
task: chores-write-api
artifact: pr
branch: chores-write-api
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/15
---

# feat(chores): add chore create and delete routes

## Summary

A household member can add a custom chore to a room (elastic or one-off, with an optional first due day `dueOn`) and delete a chore through the API. `nextDueAt` is computed on the server in the household's time zone, each room's `choreCount` stays equal to its chores, and a household holds at most 400 chores (chore, room and appliance POSTs answer 409 above it). Custom `fixed` (RRULE) recurrences are moved to the follow-up `chores-fixed-rules`: until then they answer 400 "Fixed repeat rules are not supported yet". Editing a chore (PATCH) is split off to `chores-edit-api`.

## Changes

- `api/src/recurrence.js`: new one-off recurrence `{ type: "once" }`; `nextDueAt` returns `null` for it.
- `api/src/validation/chores.js` (new): `parseCreateChoreBody` validates the whole body before any read or write and names every invalid field at once (title 1–80, `roomId`, `recurrence`, `minutes`, `effort`, `importance`, `notify`, `action`, `applianceType`, `assignee`, `dueOn` from today to 2 years ahead); defaults for the optional fields; unknown fields ignored.
- `api/src/catalog/build.js`: `buildNewChore` builds the stored chore with the copies `room: { id, name }` and `appliance: { type, name }` and `nextDueAt` = local midnight of `dueOn` or today.
- `api/src/db/households.js`: `MAX_CHORES = 400`; `createChore` and `deleteChore` in one transaction each, reads first, `choreCount` recomputed from the room's chore query; `createRoom` and `addAppliance` now check the chore cap too (closes TD-households-write-api-F1).
- `api/src/routes/households.js`: `POST /api/households/:householdId/chores` (201, `Location`, the chore as the list returns it) and `DELETE /api/households/:householdId/chores/:choreId` (204; completions are kept); 401 → 404 → 403 before validation; a missing room, appliance or assignee answers 400 with `fields`; the chore cap answers 409.
- Tests: `api/test/chores-write.test.js`, `api/test/chores-validation.test.js` (new), one test in `api/test/recurrence.test.js`.

Production code: 5 files, +316 / −15 lines, no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (task-testing, round 1, on the emulators with the demo households): create an elastic chore with defaults (due today, `choreCount` + 1); create an appliance chore with every optional field and a `dueOn` 3 days ahead (`due: "upcoming"`); create a one-off chore; post invalid bodies and references (400 naming every field, nothing written); post a `fixed` rule (400 placeholder); delete a chore (204, then 404; completions kept; `choreCount` − 1); no token → 401, non-member → 403. Result: API 86 passed, web 71 passed, 14 exploratory checks passed.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 3 (plan v4) | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- TD-chores-write-api-1: a `fixed` recurrence answers 400 "Fixed repeat rules are not supported yet" (no RRULE allow-list yet); the `fixed` parts of R4 and R6 and all of R5 in `scope.md` moved to `chores-fixed-rules`.

## Follow-ups

- chores-fixed-rules: custom `fixed` recurrences with the RRULE allow-list (SEC-9) and their first occurrence; removes TD-chores-write-api-1.
- chores-edit-api: PATCH a chore (fields, recurrence with rescheduling, `dueOn`, move to another room or appliance with both `choreCount`s).
