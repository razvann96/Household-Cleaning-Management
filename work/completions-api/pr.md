---
task: completions-api
artifact: pr
branch: completions-api
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/18
---

# feat(completions): complete a chore (done, partial, skipped, postponed)

## Summary

A household member can mark a chore done, partly done, skipped or postponed, today or on one of the last 7 days. The API records who did it, moves the chore's schedule and adds the minutes to the member's monthly total, all in one Firestore transaction.

Route: `POST /api/households/:householdId/chores/:choreId/completions`, body `{ status, on?, minutes?, until? }`.

## Changes

- `api/src/recurrence.js`: the next due day of a fixed rule is the first rule day strictly after the completion day, counted from `since`, over whole periods with INTERVAL phase, searched at most 731 days ahead (`null` if none). Replaces `rrule`'s open-ended `after()`, which could walk to year 9999 (removes TD-chores-fixed-rules-F1). Also follows RFC 5545 for a negative BYSETPOS beyond the set, where `rrule` 2.8.1 is wrong.
- `api/src/validation/chores.js`: exports `isDay(text)`, reused by `checkDueOn`.
- `api/src/validation/completions.js` (new): `parseCompletionBody`: `status`, `on` (today down to 7 days back), `minutes` (integer 0–600, for `done`/`partial` only), `until` (for `postponed`: tomorrow up to 30 days ahead).
- `api/src/completions.js` (new): pure `buildCompletion`: minutes (`partial` = half by default, skipped/postponed 0), `doneAt` (now for today, local noon for an earlier day), schedule changes per status, the `previous` snapshot for a later undo. A completion for a day before the current `lastDoneAt` day only records; a one-off chore is never due again.
- `api/src/db/households.js`: `createCompletion` in one transaction: reads household, chore and the day's completion, then creates the completion (ID `<choreId>--<day>`, so a repeat answers 409), updates the chore and increments `stats/{YYYY-MM}.minutes.<uid>`. `previous` is never returned.
- `api/src/routes/households.js`: the POST route; 201 with `Location` and `{ completion, chore }` (chore with `due`).
- `api/src/validation/rrule.js`: comments only.
- `api/package.json`: `rrule` moves to `devDependencies`; no source imports it, the tests keep it as the reference.
- Tests: `api/test/completions-api.test.js` (new, T1–T12), `api/test/recurrence.test.js` (T13–T15, BYSETPOS).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks: start the emulators and the API (`npm --prefix api run emulators`, `npm --prefix api run dev`), seed the demo (`npm --prefix api run seed`) and get a token (`npm --prefix api run token`). Then:

- `POST /api/households/<id>/chores/<choreId>/completions` with `{ "status": "done" }`: 201, `Location`, `by` the caller, no `previous`, schedule moved.
- `partial`, `skipped`, `postponed` (with `until`), and `on` up to 7 days back.
- A second POST for the same chore and day: 409, nothing changed.
- `households/<id>/stats/<YYYY-MM>` in the Emulator UI holds the month's minutes per member.
- Invalid `status`, `on`, `minutes` or `until`: 400 with `fields`; no token 401; another household's member 403; unknown chore 404.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (API 119, web 71, 16 exploratory checks) |

## Tech debt

- TD-completions-api-1: a fixed rule whose next day is more than 732 days after the completion day gets `nextDueAt: null` (only Feb 29 yearly rules and very large INTERVALs reach it). Accepted by R11.

## Follow-ups

- completions-undo: `DELETE .../completions/:completionId` restores `previous` and decrements the month's minutes.
- room-completions: mark every due chore of a room done in one transaction.
