---
task: chores-edit-api
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: chores-edit-api
roadmap_item: chores-edit-api
---

# Scope: Edit a chore (PATCH)

## Goal

A household member can change any field of a chore through the API: its details, its recurrence (with rescheduling), its next due day (`dueOn`), and its room or appliance. `nextDueAt`, a fixed rule's `recurrence.since` and both rooms' `choreCount` stay correct, and a moved catalog chore keeps its ID without being overwritten later.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `PATCH /api/households/:householdId/chores/:choreId` changes only the given fields (DATA-6) and answers 200 with the chore as the chores list returns it (ISO dates, `due`) | Given a chore and `{ minutes: 30 }`, when patched, then 200, `minutes` is 30 and every other field, `nextDueAt` included, is unchanged. |
| R2 | Patchable: `title`, `action`, `recurrence`, `minutes`, `effort`, `importance`, `notify`, `assignee` (null = the pool), `dueOn`, `roomId`, `applianceType`, with the POST rules; unknown fields ignored; `lastDoneAt` and `nextDueAt` are never set directly | Given `{ nextDueAt: "2020-01-01", title: "Mop" }`, then only the title changes. |
| R3 | Validation before any read or write (API-5): every invalid field at once, 400 with `fields`; a body with no patchable field answers 400 | Given `{ title: "", effort: 9 }`, then 400 naming `title` and `effort`; given `{}`, then 400 and nothing is written. |
| R4 | `dueOn` (from today to 2 years ahead, household time zone) sets the next due day: elastic and once → its local midnight; fixed → the first rule day on or after it, which becomes `recurrence.since` | Given a weekly Monday chore and a Wednesday `dueOn`, then `nextDueAt` and `since` are the next Monday's local midnight; a past `dueOn` answers 400. |
| R5 | A new `recurrence` without `dueOn` reschedules from history: elastic → `lastDoneAt` + `everyDays` (may be overdue), else the current `nextDueAt`; fixed → its first rule day from today (new `since`); once → the current `nextDueAt`, else today | Given an elastic chore done 10 days ago changed to `everyDays: 7`, then `due` is `overdue`; given a rule change, then `since` and `nextDueAt` are the new rule's first day from today. |
| R6 | Moving: `roomId` and/or `applianceType` are checked in the transaction (400 on the field when the room is not in the household or the appliance not in the target room); the chore's `room` and `appliance` copies are updated (DATA-3); a room change without `applianceType` sets `appliance` to null | Given a fridge chore moved to the bathroom without `applianceType`, then its `room` is the bathroom and `appliance` is null; given an unknown `roomId`, then 400 `fields.roomId` and nothing is written. |
| R7 | A move keeps the chore ID (its completions refer to it) and recomputes both rooms' `choreCount` from the `room.id` query in the same transaction; an orphan chore (old room gone) updates only the new room | Given rooms with n and m chores, after a move their `choreCount`s are n − 1 and m + 1. |
| R8 | `addAppliance` never overwrites a chore: a built catalog chore ID already used by a chore of another room gets a Firestore auto-ID instead; one of the same room is still skipped (orphan rule) | Given a catalog fridge chore moved out of the kitchen, when the fridge is deleted and added again to the kitchen, then the moved chore is unchanged and the kitchen gets a new fridge chore. |
| R9 | `assignee` must be null or a household member; unknown or malformed `choreId` answers 404 | Given a non-member uid as `assignee`, then 400 `fields.assignee`; given an unknown `choreId`, then 404. |
| R10 | Access: any member (D60); 401 / 404 / 403 as on the other household routes (D44) | Given a non-member, when they patch a chore, then 403 and nothing changes. |

## Out of scope

- Completions, `lastDoneAt`, undo, postponing by status (`completions-api`); bounding `nextOccurrenceDay` (TD-chores-fixed-rules-F1, `completions-api`).
- Changing the chore cap or moving chores between households; bulk edits.
- Web UI (`chores-crud-ui`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Reschedule from history (`lastDoneAt`) on a recurrence change | honest due state; reuses `nextDueAt()` | one rule per type | chosen |
| Reschedule like a new chore (due today) | simplest | 7 → 14 days makes the chore due today | rejected |
| Keep `nextDueAt` until the next completion | no rescheduling code | a new fixed rule keeps a wrong day | rejected |
| Room change drops the appliance unless given | predictable | one more field to send | chosen |
| Keep the appliance when the new room has it | convenient | result depends on data | rejected |
| Keep ID on move; `addAppliance` reads built IDs (`tx.getAll`) and uses an auto-ID on a clash | history intact, nothing overwritten | one extra read in `addAppliance` | chosen |
| Skip the clashing catalog chore | less code | the re-added appliance misses a chore | rejected |
| New auto-ID on move (delete + create) | no clash | breaks `completions.chore.id` | rejected |

Sources:

- https://firebase.google.com/docs/firestore/manage-data/transactions (reads before writes)
- https://cloud.google.com/nodejs/docs/reference/firestore/latest/firestore/transaction (`getAll`, `update`)
- https://firebase.google.com/docs/firestore/manage-data/add-data#update-data (partial update, dot notation)
- https://github.com/jkbrzt/rrule (2.8.1, D37)

## Constraints and assumptions

- One transaction, reads first (DATA-5): household (time zone), chore, old and new room with their chores; as `createChore`.
- The POST field checks in `validation/chores.js` are reused; "today" is the household's calendar day (DATA-9); fixed `since` via `firstRuleDay` (as POST).
- `applianceType` without `roomId` must be an appliance of the chore's current room.
- No new dependency; a PATCH to a chore with its current values is a valid no-op (200).

## Impact

- Code areas touched: `api/src/routes/households.js`, `api/src/db/households.js` (`updateChore`, `addAppliance`), `api/src/validation/chores.js`, possibly `api/src/catalog/build.js` (rescheduling); tests.
- Blast radius: medium: a new write path on chores and a change to the appliance POST; reads unchanged.
- Increment budget: fits, tightly (about 250–300 lines in 4 files). If planning finds it over, R8 is the first part to split off.

## Split and placeholders

None needed. Docs: the roadmap's `chores-edit-api` note on the ID clash is resolved by R8.

## Follow-ups

- None

## Open questions

- None
