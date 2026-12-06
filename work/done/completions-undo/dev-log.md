---
task: completions-undo
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: completions-undo

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `applied` in `buildCompletion`"

- Commit: `1f44f14` feat(completions): store the applied schedule changes in each completion
- Changes: `api/src/completions.js`: `changes` computed before the completion object; the completion gains `applied: changes` next to `previous`, one comment for both (internal, API-9)
- Changes: `api/test/completions-api.test.js`: `applied` assertions in two existing POST tests (T1)
- Decisions: the old comment's "R10" (a requirement of `completions-api`) replaced by a description of both fields
- Tests: T1: the `done` test asserts stored `applied.lastDoneAt` = NOW and `applied.nextDueAt` = day +14; the "day before lastDoneAt" test asserts stored `applied` is `{}`; the existing `deepEqual` on the response proves `applied` is not returned
- Review focus: `applied` and the chore update share the same `changes` object; Firestore stores `{}` as an empty map
- Deviation from the plan: none

## Increment 2: plan step "2. `deleteCompletion` in the household store"

- Commit: `28e825d` feat(completions): add the deleteCompletion storage function
- Changes: `api/src/db/households.js`: `deleteCompletion({ householdId, choreId, completionId })` after `createCompletion`; private `sameInstant` helper after `toCompletionRecord`, whose comment now names `applied` too
- Decisions: `statsRef` built outside the transaction from `completionId.slice(-10, -3)`; the chore read is skipped when `applied` is empty and the stats read when `minutes` is 0, so `restore` needs no `keys.length` test (a non-null chore implies keys)
- Tests: none in this commit (no route yet); covered by T2–T7 in increment 3; the suite still passes (119)
- Review focus: all reads before the first write (DATA-5); `tx.update` only when the chore exists (R6); a missing chore field reads as `undefined` and compares as `null`; `previous?.[key] ?? null` for a completion with `applied` but a partial `previous`; stats written with a map key under `merge`, as in `createCompletion`
- Deviation from the plan: none

## Increment 3: plan step "3. The route"

- Commit: `ffdb83d` feat(completions): add the DELETE route that undoes a completion
- Changes: `api/src/routes/households.js`: `isDay` added to the import from `validation/chores.js`; `router.param("completionId")` after the `choreId` handler; `router.delete(".../completions/:completionId")` after the completion POST, 404 `Household not found` / `Completion not found`, else 204
- Changes: `api/test/completions-api.test.js`: helpers `undo`, `setMinutes`, `schedule`, `YESTERDAY_NOON` and six new tests (T2–T7)
- Decisions: none
- Tests: in `api/test/completions-api.test.js`, helpers `undo` (OWNER by default, so caller ≠ author), `setMinutes`, `schedule`. T2 done/skipped/postponed each restored to the seeded schedule, minutes back to 50, no body; T3 older undone first keeps the newer schedule, then the newer restores the older's; T4 PATCH `dueOn` +3 then undo keeps day +3 and the done's `lastDoneAt`; T5 two seed-shape completions (MEMBER with 10 minutes, OWNER with none) → schedule unchanged, both values 0; T6 chore deleted, then undo → 204, minutes 0; T7 unknown ID, other chore's path, `x` → 404, no token 401, OUTSIDER 403, nothing changed, then 204 and a second 404
- Review focus: the param check is the only guard for `:completionId` (no `ID_PATTERN`, IDs can exceed 128 chars); it runs after `requireMember` and `choreId` (401, 404/403 order)
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 125 passed, 0 failed; web 71 passed, 0 failed (web code unchanged, run once at increment 1) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | not run: `web/` unchanged (AGENTS.md rule 8) |

Size: 99 insertions, 9 deletions in 3 production files (`git diff main --stat -- api/src`: completions.js 18, households store 59, router 31), against the plan's ~75; within the budget; no new dependency.

## Notes for testing

- Start the emulators and the API (`AGENTS.md`), POST a completion, then `DELETE` the POST's `Location` with a member's token: 204; the chore's `lastDoneAt`/`nextDueAt` return to their values before the POST unless a later completion or PATCH changed them.
- Seed completions (`npm --prefix api run seed`, if used) have no `applied`: undoing them never changes a chore, and the stats value becomes `max(0, v − minutes)`, usually 0, since the seed writes no stats.
- No UI: the route is API only (`today-ui` adds it).
