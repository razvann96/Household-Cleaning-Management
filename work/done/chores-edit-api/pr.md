---
task: chores-edit-api
artifact: pr
branch: chores-edit-api
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/17
---

# feat(chores): edit a chore with PATCH /api/households/:householdId/chores/:choreId

## Summary

A household member can change any field of a chore through the API: its details, its recurrence (with rescheduling from history), its next due day (`dueOn`) and its room or appliance. `nextDueAt`, a fixed rule's `recurrence.since` and both rooms' `choreCount` stay correct, and a catalog chore moved to another room keeps its ID without being overwritten when the appliance is added again. No new dependency.

## Changes

- `api/src/validation/chores.js`: the POST checks moved into a shared `choreChecks`; new `parsePatchChoreBody` checks only the given fields of the patchable set (`title`, `action`, `recurrence`, `minutes`, `effort`, `importance`, `notify`, `assignee`, `dueOn`, `roomId`, `applianceType`), never applies POST defaults, ignores unknown fields and `lastDoneAt`/`nextDueAt`, and answers 400 `fields.body` when nothing is left.
- `api/src/catalog/build.js`: `buildChoreChanges` works out the schedule: `dueOn` → its local midnight (elastic, once) or the first rule day on or after it, stored as `since` (fixed); a new recurrence without `dueOn` → from `lastDoneAt` (elastic, may be overdue), the first rule day from today (fixed) or the current `nextDueAt`; the same rule resent changes nothing.
- `api/src/db/households.js`: `updateChore` reads the household, the chore and the source and target rooms before any write (DATA-5), checks the room and appliance, updates the `room`/`appliance` copies, keeps the chore ID on a move and recounts both rooms' `choreCount` from the query; an orphan chore recounts only the target. `addAppliance` reads the built catalog IDs first and gives a clashing ID (a chore moved to another room) a Firestore auto-ID instead of overwriting it.
- `api/src/routes/households.js`: the PATCH route; 401/403/404 as on the other household routes, 404 for an unknown or malformed `choreId`, 400 with `fields`, 200 with the chore as the list returns it.
- Tests: `chores-validation.test.js`, `chores-write.test.js` (PATCH end to end, responses compared with the stored list), `appliances-write.test.js` (no overwrite after a move).

Size: 278 changed production lines in 4 files.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks, with the emulators, `seed:catalog`, `seed` and the API running, `PATCH /api/households/<id>/chores/<choreId>` as a member:

- `{ "minutes": 30 }` → 200, only `minutes` changes; `{ "nextDueAt": "2020-01-01", "title": "Mop" }` → only the title changes.
- `{ "title": "", "effort": 9 }` → 400 naming both; `{}` → 400 `fields.body`.
- A weekly-Monday chore with a Wednesday `dueOn` → `since` and `nextDueAt` the next Monday; a past `dueOn` → 400.
- An elastic chore done 10 days ago changed to `everyDays: 7` → `due` is `overdue`.
- Move a kitchen fridge chore to the bathroom without `applianceType` → same ID, `appliance` null, kitchen count − 1, bathroom + 1; an unknown `roomId` → 400 `fields.roomId`, nothing written.
- Then delete the kitchen fridge (`?cascade=true`) and add it again → the moved chore is unchanged; the kitchen gets a new fridge chore with an auto-ID.
- A non-member `assignee` → 400; an unknown `choreId` → 404; a non-member caller → 403.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None added.
- Optional review nits not applied: F1 (read the two rooms with `Promise.all`), F2 (check counts right after the refused PATCHes in the test).

## Follow-ups

- task-doc-updates: extend D61 to chore copies (a title change leaves completions' `chore.title` as it was) and record that D63 catalog IDs are no longer guaranteed after a move (review F3); resolve the roadmap note on the ID clash.
- chores-crud-ui: the edit form in the web app.
- completions-api: bound `nextOccurrenceDay` (TD-chores-fixed-rules-F1).
