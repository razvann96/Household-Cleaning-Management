---
task: room-completions
artifact: pr
branch: room-completions
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/20
---

# feat(completions): complete a room in one step

## Summary

A household member records a whole room at once ("the whole kitchen is done"): `POST /api/households/:householdId/rooms/:roomId/completions` with `{ chores: [{ id, status }], minutes? }`. Each listed chore gets today's completion, `done` or `skipped` ("not dirty yet"), in one Firestore transaction. The room's time can be given once and is split over the done chores in proportion to their default minutes.

## Changes

- `api/src/validation/completions.js`: `parseRoomCompletionBody` checks the body before any write: 1–100 chores, unique IDs, status `done` or `skipped`, `minutes` an integer 0–600 (400 `fields.chores` / `fields.minutes`).
- `api/src/completions.js`: `splitMinutes(total, weights)` splits the total by the largest remainder method (shares always add up to the total; all weights 0 means an equal split); `buildRoomCompletions` builds each chore's completion with the existing `buildCompletion`, pairing status and share by chore ID.
- `api/src/db/households.js`: `createRoomCompletions` reads the household, the room, the listed chores and their completions for today, then writes. A chore that is unknown or whose stored `room.id` is another room refuses the whole list. A chore already completed today is left out and reported in `skipped`. The month's minutes grow once, by the recorded sum. The private `toStoredChore` is now shared with `createCompletion`.
- `api/src/routes/households.js`: the route; 201 `{ completions, chores, skipped }` without `Location`, 200 when nothing was recorded, 404 / 401 / 403 as for the other room routes.
- `api/test/room-completions.test.js`: HTTP tests T1–T3 and T5–T9 and the `splitMinutes` unit test T4.
- Each room completion keeps `previous` and `applied`, so the existing single `DELETE .../chores/:choreId/completions/:completionId` undoes it on its own.
- No new dependency; no web UI in this task (the tick list comes with `today-ui`).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Results at the tested commit: API 134 passed, web 71 passed, lint clean, web build passes.

Manual checks against the emulators with the seeded `demo-apartment` household (task-testing, round 1):

- Kitchen: two done chores and one skipped with `minutes: 25` → 201, 13 / 12 / 0 minutes, next due +3 / +1 / +7 days, the skipped chore's `lastDoneAt` kept.
- The same list again → 200, every chore in `skipped`; a mix of a chore done today and a new one → only the new one is recorded, with all the minutes.
- Undoing one room completion with the single `DELETE` → 204, schedule and month's minutes restored.
- Invalid bodies (12 kinds), a chore of another room, an unknown ID → 400 and nothing written; unknown room 404, no token 401, outsider 403.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- None new: `today-ui` builds the tick list, `adaptive-frequencies` reads the skips.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01KuBRnxz5WTzmf9mVepyuSJ
