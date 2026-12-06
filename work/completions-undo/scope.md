---
task: completions-undo
artifact: scope
version: 1
status: confirmed            # draft | confirmed (only after the user confirms)
branch: completions-undo
roadmap_item: completions-undo
---

# Scope: Undo a completion

## Goal

A household member can undo a recorded completion: the record and its minutes disappear, and the chore gets back its previous schedule when nothing has moved it since.

## Requirements

Route: `DELETE /api/households/:householdId/chores/:choreId/completions/:completionId` (the POST's `Location`), 204 without a body (API standard).

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | POST stores `applied`, the schedule changes it made (`{}` for a record-only completion), never returned | After a `done` POST the stored completion has `applied: { lastDoneAt, nextDueAt }` equal to the chore's new values; the response has no `applied` |
| R2 | Undo restores `previous` when the chore still holds every field of a non-empty `applied` | Given a `done` (or `skipped`, `postponed`) completion, when any member DELETEs it, then 204, the completion is gone and the chore's `lastDoneAt` and `nextDueAt` equal `previous` |
| R3 | When the chore no longer holds `applied` (a later completion, a PATCH, a time zone change), undo deletes the record and minutes only | Given completions A then B, when A is undone, then 204, A is gone and the chore keeps B's schedule; undoing B then restores A's state (stack order) |
| R4 | Undo subtracts the completion's minutes from `stats/{month}.minutes.<by.uid>`, never below 0 | Given 30 minutes recorded, after the DELETE the month's value is 30 less; given a stats value of 10 (or none) and a 30-minute completion, it becomes 0 |
| R5 | A completion without `applied` (seed, or made before this task) or with `applied: {}` only deletes and subtracts | A seed completion is deleted with 204, the chore's schedule is unchanged, no stats value goes negative |
| R6 | A completion whose chore was deleted can still be undone | Given a deleted chore, when its completion is DELETEd, then 204, the completion and its minutes are gone |
| R7 | Not found and access | Unknown completion, a `:choreId` that is not the completion's chore, or a second DELETE → 404; no token → 401; non-member → 403; nothing written in each case |

## Out of scope

- A GET for one completion and history lists (`history-infinite-scroll`; TD-completions-api-F1 stays open).
- Whole-room completion (`room-completions`); any web UI (`today-ui`).
- Writing `stats` in the demo seed.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Store `applied` in the completion, compare on undo | exact for all statuses; safe after PATCH or time zone change | one internal field, 2 lines in `buildCompletion` | chosen |
| Derive per status (`lastDoneAt == doneAt`, recompute `nextDueAt`) | no new field | wrong after a recurrence PATCH or time zone change | rejected |
| Undo only the latest completion | simple | overwrites a later PATCH; old mistakes not removable | rejected |
| Out of order: delete, keep schedule | wrong old entries removable; stack order works | none | chosen |
| 409 unless latest | strict | old entries can never go | rejected |
| Any member, any age (D60) | simple; safe because the schedule is checked | anyone can remove another's credit | chosen |
| Author or owner / 7-day window | tighter | more rules, no real risk avoided | rejected |
| Minutes: read stats, `max(0, v − m)` in the transaction | never negative, also for the seed | one extra read | chosen |
| `FieldValue.increment(-m)` / seed writes stats | no read / exact | negative counters / more seed code | rejected |

Sources:

- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://firebase.blog/posts/2019/03/increment-server-side-cloud-firestore
- https://learn.microsoft.com/azure/architecture/patterns/compensating-transaction
- https://dev.to/irina_scurtu/compensation-is-not-rollback-90m

## Constraints and assumptions

- One transaction, reads first (DATA-5): household, completion, chore, stats document; then the writes.
- The stats month comes from the completion ID's day (`<choreId>--<YYYY-MM-DD>`) and the uid from `by.uid`, not from `doneAt` in the current time zone.
- `applied` and `previous` are internal and never returned (API-9); values compared as instants (Timestamp vs Timestamp, `null` vs `null`).
- Restoring writes `previous` as stored (`null` stays `null`); `due` follows from it.
- No new dependency.

## Impact

- Code areas touched: `api/src/completions.js` (`applied`), `api/src/db/households.js` (`deleteCompletion`), `api/src/routes/households.js` (DELETE route), tests; `docs/ARCHITECTURE.md` data model later.
- Blast radius: low: a new route; the POST only gains an internal field.
- Increment budget: fits (estimate about 80 production lines, 3 files).

## Split and placeholders

None needed.

## Follow-ups

- None new (`history-infinite-scroll` resolves TD-completions-api-F1).

## Open questions

- None
