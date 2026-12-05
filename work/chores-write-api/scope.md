---
task: chores-write-api
artifact: scope
version: 1
status: confirmed            # draft | confirmed (only after the user confirms)
branch: chores-write-api
roadmap_item: chores-write-api
---

# Scope: Chores write API (create and delete)

## Goal

A household member can add a custom chore to a room (fixed, elastic or one-off, with an optional first due day) and delete a chore through the API. `nextDueAt` is computed on the server in the household's time zone, rooms' `choreCount` stays correct, and a household holds at most 400 chores. Editing a chore (PATCH) is split off to `chores-edit-api`.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `POST /api/households/:householdId/chores` creates a chore with a Firestore auto-ID and answers with the chore as the chores list returns it (ISO dates, `due`) | Given a member and a valid body, when posted, then 201 with `Location` `…/chores/<id>` and the chore, which the `?roomId=` list then contains. |
| R2 | Body: required `title` (trimmed, 1–80), `roomId`, `recurrence`; optional, with defaults: `applianceType` (null), `action` (catalog key or null), `minutes` 15 (integer 1–240), `effort` 2 and `importance` 2 (integer 1–3), `notify` `"digest"` (`never`, `digest`, `push`), `assignee` null (the pool), `dueOn` | Given only `title`, `roomId` and `recurrence`, when posted, then the stored chore has every default and `lastDoneAt: null`. |
| R3 | The chore stores the copies `room: { id, name }` and `appliance: { type, name }` (or null) from the room read in the transaction (DATA-3) | Given `applianceType: "fridge"` for a kitchen with a fridge, then the chore carries the room's name and the fridge's stored name. |
| R4 | `recurrence` is `{ type: "elastic", everyDays }` (integer 1–365), `{ type: "fixed", rule }` or the new `{ type: "once" }`; `nextDueAt` in `recurrence.js` returns `null` for `once` (no next occurrence after it is done) | Given `{ type: "once" }`, then the chore is stored with that recurrence, and `nextDueAt({ type: "once" }, …)` returns `null`. |
| R5 | A fixed `rule` passes an allow-list (SEC-9): at most 200 characters; `FREQ` DAILY, WEEKLY, MONTHLY or YEARLY; optional `INTERVAL` 1–99, `BYDAY`, `BYMONTHDAY`, `BYMONTH`, `BYSETPOS`; no other part (no `DTSTART`, `COUNT`, `UNTIL`, time parts); at least one occurrence in the next 2 years | Given `FREQ=WEEKLY;BYDAY=MO` it is accepted; given `FREQ=HOURLY`, `FREQ=WEEKLY;COUNT=3` or `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30`, then 400 with `fields.recurrence`. |
| R6 | First due day: `dueOn` (a real `YYYY-MM-DD` day, from today to 2 years ahead in the household's time zone) → its local midnight; without it, elastic and one-off are due today, fixed takes its first occurrence from today (`firstDueAt`) | Given `dueOn` 3 days ahead, then `nextDueAt` is local midnight of that day; given no `dueOn` and an elastic recurrence, then `due` is `today`; given a past `dueOn`, then 400. |
| R7 | Validation before any read or write (API-5): every invalid field at once, unknown fields ignored, 400 with `fields`; references are checked in the transaction and answer 400 with the field: `roomId` not a room of the household, `applianceType` not in that room, `assignee` not a member | Given `{ title: "", minutes: 0 }`, then 400 naming `title`, `minutes`, `roomId`, `recurrence`; given an unknown `roomId`, then 400 `fields.roomId` and nothing is written. |
| R8 | `DELETE /api/households/:householdId/chores/:choreId` deletes the chore; its completions are kept (as D61) | Given a chore, when deleted, then 204, the list no longer has it and its completions are still there; an unknown or malformed `choreId` answers 404. |
| R9 | Chore POST and DELETE keep the room's `choreCount` equal to its chores, recomputed from the `room.id` query in the same transaction | Given a room with n chores, after a POST its `choreCount` is n + 1, after a DELETE n. |
| R10 | At most 400 chores per household (`MAX_CHORES`), counted by a query in the transaction of chore POST, room POST and appliance POST; over it, 409 and nothing is written (closes TD-households-write-api-F1) | Given a household at 400 chores, when a chore, a room or an appliance with chores is posted, then 409 and the chore count is unchanged. |
| R11 | Access: any member (D60); 401 / 404 / 403 as on the other household routes (D44) | Given a non-member, when they post or delete a chore, then 403 and nothing changes. |

## Out of scope

- Editing a chore: PATCH of fields, rescheduling, moving to another room or appliance (`chores-edit-api`).
- Completions and `lastDoneAt` (`completions-api`); a one-off chore's state after it is done.
- Assignment rotation, custom actions or appliance types outside the catalog, web UI (`chores-crud-ui`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| One-off as `{ type: "once" }` plus an optional `dueOn` for every type | one first-due mechanism for all types; the recurrence stays a rule, not a date | one more body field | chosen |
| One-off as `{ type: "once", on: "<day>" }` | the date lives in the recurrence | no first due day for the other types | rejected |
| RRULE allow-list checked by hand, then `rrule` for the occurrence | known-good shapes (SEC-9); no new dependency (`rrule` 2.8.1, D37) | a small parser | chosen |
| Any string `RRule.parseString` accepts | less code | its validation is not documented; allows `COUNT`, `UNTIL`, time parts | rejected |
| Cap of 400 chores per household, counted in the transaction | bounds the time zone transaction (10 MiB, 270 s), in-memory reads (D28) and the daily plan | one count query per POST | chosen |
| No cap (the 500-write limit is gone) | less code | unbounded households | rejected |
| Split PATCH into `chores-edit-api` | fits the budget; moving needs its own care (chore IDs) | two tasks | chosen |

Sources:

- https://docs.cloud.google.com/firestore/quotas (no per-transaction write count; 10 MiB request, 270 s)
- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://github.com/jkbrzt/rrule
- https://snyk.io/advisor/npm-package/rrule (2.8.1 latest)
- https://datatracker.ietf.org/doc/html/rfc5545#section-3.3.10

## Constraints and assumptions

- Writes run in one transaction, reads first (DATA-5), as `createRoom`, whose room cap counts with a `select().limit()` query in the transaction.
- Fixed rules run on floating days, then `startOfDay` (D37); "today" is the household's calendar day (DATA-9).
- `assignee` is checked against `res.locals.household.members`; the household is not re-read for it.
- No new dependency; the 409 messages follow `ROOM_CONFLICTS` / `APPLIANCE_CONFLICTS`.

## Impact

- Code areas touched: `api/src/routes/households.js`, `api/src/db/households.js`, new `api/src/validation/chores.js`, `api/src/recurrence.js`, possibly `api/src/catalog/build.js`; tests.
- Blast radius: medium: a new write path on chores and a new check in the room and appliance POSTs; reads unchanged.
- Increment budget: fits (about 250 lines in 5 files).

## Split and placeholders

PATCH goes to `chores-edit-api`; no placeholder needed, existing chores stay as they are. Docs: KI-read-api-2 closes (every chore write keeps `choreCount`); TD-households-write-api-F1 closes with the corrected reason (no 500-write limit today).

## Follow-ups

- chores-edit-api: PATCH a chore (fields, recurrence with rescheduling, `dueOn`, move to another room or appliance with both `choreCount`s); a moved catalog chore keeps its `<roomId>--<choreKey>` ID, which `addAppliance` (`tx.set`) could later overwrite.

## Open questions

- None
