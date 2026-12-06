---
task: completions-undo
artifact: pr
branch: completions-undo
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/19
---

# feat(completions): undo a completion

## Summary

A household member can undo a recorded completion: the record and its minutes disappear, and the chore gets back its previous schedule when nothing has moved it since. Any member may undo any completion, of any age; the schedule check keeps a later completion, PATCH or time zone change intact.

Route: `DELETE /api/households/:householdId/chores/:choreId/completions/:completionId` (the POST's `Location`), 204 without a body.

## Changes

- `api/src/completions.js`: `buildCompletion` also stores `applied`, the schedule fields the POST wrote to the chore (`{}` when it only recorded). Internal, never returned, like `previous`.
- `api/src/db/households.js`: `deleteCompletion` in one transaction, all reads first: household, completion, the chore (only when `applied` is non-empty) and `stats/{YYYY-MM}` of the ID's day (only when minutes > 0). It deletes the completion; restores `previous` for the applied fields only when the chore still holds every applied value (compared as instants, a missing field as `null`); subtracts the minutes from `by.uid`, never below 0. A deleted chore is skipped, so its completions can still be undone. Seed and older completions (no `applied`) only delete and subtract.
- `api/src/routes/households.js`: `router.param("completionId")` answers 404 unless the ID is `<choreId>--<YYYY-MM-DD>` with a real date (reuses `isDay`), before any read; the DELETE route answers 404 `Household not found` / `Completion not found`, else 204.
- Tests: `api/test/completions-api.test.js`: `applied` assertions in two POST tests (T1) and six undo tests (T2–T7).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks: start the emulators and the API (`npm --prefix api run emulators`, `npm --prefix api run dev`), seed the demo (`npm --prefix api run seed`) and get a token (`npm --prefix api run token`). Then:

- POST a `done` completion, then `DELETE` its `Location` as another member: 204, no body; the completion is gone, the chore's `lastDoneAt`/`nextDueAt` and the month's minutes are back; a second DELETE answers 404.
- `skipped` and `postponed`: undo restores `nextDueAt`.
- Completions A (yesterday) then B (today): undo A keeps B's schedule; undo B restores A's.
- `done`, then PATCH `dueOn` (or the household time zone), then undo: the newer schedule stays.
- Undo a seed completion: 204, schedule unchanged, minutes 0 for the ID's month.
- Undo after deleting the chore: 204.
- Unknown, foreign or malformed ID (`x`, `…--2026-13-40`): 404; no token 401; outsider 403; nothing changed.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved (one optional nit) |
| Tests | `test-report.md`, round 1 | pass (API 125, web 71, 11 exploratory checks) |

## Tech debt

- None new. TD-completions-api-F1 (no GET at the completion's address) stays open; `history-infinite-scroll` resolves it.

## Follow-ups

- None new.
