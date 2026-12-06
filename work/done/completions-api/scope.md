---
task: completions-api
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: completions-api
roadmap_item: completions-api
---

# Scope: Complete a chore (done, partial, skipped, postponed)

## Goal

A household member can mark a chore done, partly done, skipped or postponed, today or on one of the last 7 days; the API records who did it and moves the chore's schedule, so the due states stay honest.

## Requirements

Route: `POST /api/households/:householdId/chores/:choreId/completions`, body `{ status, on?, minutes?, until? }`.

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `done` records a completion and moves the schedule | Given a chore, when a member POSTs `{ status: "done" }`, then 201 with `Location`, `{ completion, chore }` (chore with `due`), `completion.by` the caller, `lastDoneAt` = `doneAt`, `nextDueAt` from the recurrence after that day |
| R2 | `partial` moves the schedule like `done`, half the minutes by default | Given a 30-minute chore, when `{ status: "partial" }` is posted, then `completion.minutes` is 15 and `lastDoneAt`/`nextDueAt` move as for `done` |
| R3 | `skipped` moves `nextDueAt` from that day, keeps `lastDoneAt`, 0 minutes | Given an elastic 7-day chore, when `{ status: "skipped" }` is posted today, then `nextDueAt` is today + 7, `lastDoneAt` unchanged, minutes 0 |
| R4 | `postponed` moves `nextDueAt` to `until` (default tomorrow, at most 30 days after today), keeps `lastDoneAt`, 0 minutes | Given a chore, when `{ status: "postponed" }` is posted, then `nextDueAt` is tomorrow's local midnight; `until` in the past, today or > 30 days ahead answers 400 `fields.until` |
| R5 | `on` (`YYYY-MM-DD`, default today) marks an earlier day, at most 7 days back | `on` = yesterday stores `doneAt` at local noon of that day and schedules from it; a future day or 8 days back answers 400 `fields.on`, nothing written |
| R6 | A completion for a day before the current `lastDoneAt` day only records | Given `lastDoneAt` yesterday, when `on` = 3 days ago is posted, then 201 and the chore's `lastDoneAt` and `nextDueAt` are unchanged |
| R7 | One completion per chore per day (ID `<choreId>--<day>`) | A second POST for the same chore and day answers 409, and the first completion and the chore are unchanged |
| R8 | Optional `minutes` (integer 0–600) overrides the default for `done`/`partial`; ignored for `skipped`/`postponed` | `{ status: "done", minutes: 45 }` stores 45; `minutes: 601` or `"x"` answers 400 `fields.minutes` |
| R9 | Minutes per member per month, in the same transaction | After R1, `households/{id}/stats/{YYYY-MM}` (month of the day, household time zone) has `minutes.<uid>` increased by the completion's minutes (`FieldValue.increment`) |
| R10 | The completion keeps the chore's previous `lastDoneAt` and `nextDueAt` for a later undo, never returned | The stored completion has `previous: { lastDoneAt, nextDueAt }`; the response's `completion` has no `previous` (API-9) |
| R11 | A fixed chore's next day is the first rule day strictly after the completion day, counted from `since`, searched at most 731 days ahead; none → `null` | Monday rule done on Sunday → due Monday; done before `since` → stays `since`; `FREQ=YEARLY;INTERVAL=99` → `nextDueAt: null`, and the search returns without walking to year 9999 (removes TD-chores-fixed-rules-F1) |
| R12 | A one-off chore is never due again after `done`, `partial` or `skipped` | Given `{ type: "once" }`, when `done` is posted (also with `nextDueAt` already `null`), then 201 and `nextDueAt: null` |
| R13 | Invalid input and access | Unknown `status` → 400 `fields.status`; unknown chore → 404; no token → 401; non-member → 403; nothing written in each case |

## Out of scope

- Undo (`completions-undo`) and marking a whole room done (`room-completions`).
- Listing completions / history (`history-infinite-scroll`); any web UI (`today-ui`).
- Recording a completion on behalf of another member (`by` is always the caller).
- Updating completion copies on chore or room edits (D61).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| One completion per chore per day, ID `<choreId>--<day>`, 409 on repeat | double tap safe; matches the seed | no two partials on one day | chosen |
| Auto-IDs, several per day / replace on repeat | flexible | double counts minutes / silent overwrite | rejected |
| Snapshot `previous` in the completion | exact undo, even after `dueOn` or staggering | one internal field | chosen |
| Undo recomputed from earlier completions | no extra field | loses `dueOn`/staggered first days | rejected |
| Monthly `stats/{YYYY-MM}.minutes.<uid>` with `FieldValue.increment` | DATA-3 counter; 30-day balance possible later; household doc stays small | one more document | chosen |
| All-time `memberMinutes` map on the household / no counter | simpler | no time window / misses DATA-3 counter | rejected |
| Bounded hand-written next-day search (731 days) | stops for rules without matches | some code | chosen |
| `rrule` `after()`/`between()`/`until` | no code | iterate to year 9999 when no day is emitted (read in `rrule` 2.8.1 `iter/index.js`, `iterresult.js`) | rejected |
| `skipped` only recorded / `postponed` always tomorrow | simpler | skipped chore stays overdue / no chosen day | rejected |

Sources:

- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://firebase.google.com/docs/firestore/manage-data/add-data#increment_a_numeric_value
- https://github.com/jkbrzt/rrule
- https://cdn.jsdelivr.net/npm/@cdmbase/rrule@2.8.2/dist/rrule.d.ts

## Constraints and assumptions

- Route per API-1; any member may complete any chore, assigned or not (D60); `by` = `{ uid, name }` from the token and the household's `members` map.
- Completion shape as in the data model plus `previous`; copies kept on later edits (D61).
- Days in the household's time zone (DATA-9); one transaction: household, chore, existing completion, then writes (DATA-5).
- `until` is ignored unless `status` is `postponed`; unknown fields ignored (API-5).
- No new dependency (`rrule` 2.8.1, `firebase-admin` already present).

## Impact

- Code areas touched: `api/src/recurrence.js`, a new `api/src/validation/completions.js`, `api/src/db/households.js` (or a new `db/completions.js`), `api/src/routes/households.js`, tests.
- Blast radius: medium: changes `nextDueAt` for fixed rules, used by the seed and catalog first due days (their rules have no `since`).
- Increment budget: fits (estimate about 270 production lines, 4–5 files); if planning exceeds it, `postponed` moves out first.

## Split and placeholders

Undo and whole-room completion become follow-ups, both needed before `today-ui` (#23). No placeholder: nothing calls them yet.

## Follow-ups

- completions-undo: `DELETE .../completions/:completionId` restores `previous` and decrements the month's minutes.
- room-completions: mark every due chore of a room done in one transaction.

## Open questions

- None
