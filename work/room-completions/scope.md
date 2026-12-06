---
task: room-completions
artifact: scope
version: 1
status: confirmed          # draft | confirmed (only after the user confirms)
branch: room-completions
roadmap_item: room-completions
---

# Scope: Complete a room in one step

## Goal

A household member records a whole room at once ("the whole kitchen is done"): for each chore they tick, done or skipped ("not dirty yet"), today, in one transaction, with the room's time optionally given once and split across the done chores.

## Requirements

Route: `POST /api/households/:householdId/rooms/:roomId/completions`, body `{ chores: [{ id, status }], minutes? }`, `status` `done` or `skipped`.

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Each listed chore gets today's completion, as the single POST would make it, all in one transaction | Given a room with chores A, B, when a member posts `{ chores: [{ id: A, status: "done" }, { id: B, status: "done" }] }`, then 201 `{ completions, chores, skipped: [] }`, two completions `<choreId>--<today>` by the caller, each chore's `lastDoneAt`/`nextDueAt` moved as by the single `done` POST |
| R2 | `skipped` entries record a skip (schedule from today, `lastDoneAt` kept, 0 minutes) | Given an elastic 7-day chore listed as `skipped`, then its completion has status `skipped`, minutes 0, `nextDueAt` today + 7, `lastDoneAt` unchanged |
| R3 | Without `minutes`, each done chore records its own default minutes | Given done chores of 10 and 20 minutes, then the completions have 10 and 20 and `stats/{month}.minutes.<uid>` grows by 30 |
| R4 | With `minutes` (integer 0–600), the total is split over the recorded done chores in proportion to their default minutes: floor each share, then the leftover minutes one by one to the largest fractions (ties in list order); all weights 0 → equal split | `minutes: 45` over done chores of 10 and 20 → 15 and 30; `minutes: 2` over four 10-minute chores → 1, 1, 0, 0; the shares always add up to `minutes` |
| R5 | A listed chore that already has a completion today is left out and reported; it gets no share of `minutes` | Given A completed today, when A and B are posted, then 201, only B is recorded, `skipped: [A]`, A's completion and schedule unchanged; all listed chores already completed → 200 with empty `completions` and `chores` |
| R6 | The month's minutes grow once, by the sum of the recorded completions | After R3 the stats document has one `FieldValue.increment(30)` for the caller; no stats write when the sum is 0 |
| R7 | Every completion stays undoable one by one (`previous`, `applied`, never returned) | Each recorded completion can be removed with the existing `DELETE .../chores/:choreId/completions/:completionId` (204), restoring that chore |
| R8 | The list is validated before any write: required, 1–100 entries, unique IDs, each status `done` or `skipped`; `minutes` 0–600 integer | Empty or missing `chores`, a duplicate ID, `status: "partial"` or `minutes: 601` → 400 `fields.chores` / `fields.minutes`, nothing written |
| R9 | Each listed chore must exist and belong to the room by its stored `room.id` (not the ID prefix, D72) | A chore of another room or an unknown ID → 400 `fields.chores`, nothing written for any chore |
| R10 | Not found and access | Unknown room → 404; no token → 401; non-member → 403; nothing written |

## Out of scope

- Choosing and pre-ticking chores (due ones ticked, rare ones not): `today-ui`; the API records only what is sent.
- Other days than today ("did it yesterday" stays per chore, `on` in the single POST); `partial` and `postponed` for rooms.
- A skip reason or frequency suggestions from skips (`adaptive-frequencies`); a room-level undo (each completion is undone alone).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Client sends the ticked chores with done/skipped | user decides on rare chores; skips feed later suggestions | longer body | chosen (replaces "every due chore" in the roadmap) |
| Server marks every due (or every scheduled) chore done | short body | silently pushes rare chores out | rejected |
| Optional total split by the chores' default minutes | room time entered once; sum exact; defaults when absent | one pure function | chosen |
| Each chore's own minutes only | no code | no way to enter the real room time | rejected |
| Weights by effort or action type | — | effort is not time; extra weight table | rejected |
| Already completed today: leave out, report | one double tap does not block the room | partial result | chosen |
| 409 for the whole request | strict | one earlier tap blocks the room | rejected |

Sources:

- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://docs.cloud.google.com/firestore/quotas
- https://en.wikipedia.org/wiki/Largest_remainder_method

## Constraints and assumptions

- One transaction, reads first (DATA-5): household, room, listed chores and their today completions (`getAll`), then writes; at most 100 chores (400 per household, D66) keeps it well inside the 10 MiB / 270 s limits.
- `buildCompletion` reused per chore (the share passed as its `minutes`); same completion shape, `by` the caller, any member (D60).
- Response 201 without `Location` (several resources; each completion's ID is in the body); 200 when nothing was recorded (API-3).
- No new dependency.

## Impact

- Code areas touched: a new `api/src/validation/` parser (or in `completions.js`), the split function in `api/src/completions.js`, `createRoomCompletions` in `api/src/db/households.js`, the route in `api/src/routes/households.js`, tests.
- Blast radius: low: a new route; the single POST and undo are unchanged.
- Increment budget: fits (estimate about 150 production lines, 4 files).

## Split and placeholders

None needed.

## Follow-ups

- None new (`today-ui` builds the tick list; `adaptive-frequencies` reads the skips).

## Open questions

- None
