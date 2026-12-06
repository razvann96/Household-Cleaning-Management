---
task: daily-plan-api
artifact: pr
branch: daily-plan-api
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/21
---

# feat(plan): daily plan within the member's time budget

## Summary

A member sets a time budget per weekday with `PATCH /api/me` and reads today's plan with `GET /api/households/:householdId/plan/today`: the chores due today or overdue (their own or the pool's) that fit in what is left of today's budget, most urgent first, so `today-ui` can show "you have 20 minutes, do these three". Day boundaries and the weekday follow the household's time zone.

## Changes

- `api/src/validation/users.js` (new): `parsePatchMeBody` checks `timeBudget`, all seven days `mon`…`sun`, integers 0–600, no extra key; the stored map is rebuilt, never the input object. Unknown body fields are dropped; a body with no `timeBudget` answers 400 `fields.body`.
- `api/src/db/users.js`: `toProfile` returns `timeBudget` only when set; `updateProfile(uid, changes)` updates in one transaction and returns null without writing when the profile is missing.
- `api/src/routes/me.js`: `PATCH /api/me` → 200 profile, 400 `fields.timeBudget` / `fields.body`, 404 without a profile.
- `api/src/db/households.js`: `listCompletionsBetween(householdId, from, to)`, a range on `doneAt` only (single-field index, no composite index).
- `api/src/plan.js` (new, pure): `periodDays` (elastic `everyDays`; fixed FREQ × INTERVAL / number of BYDAY days; once 7), `rankChores` (priority = (days late + 1) / period days × importance; ties by more days late, fewer minutes, chore ID), `packChores` (greedy: each chore that fits what is still left goes to `chores`, the rest to `later`), `buildPlan`.
- `api/src/routes/households.js`, `api/src/app.js`: the plan route behind `requireMember` (401 / 404 / 403). Today's budget is the profile's value for the local weekday, else 30 minutes; `used` sums the caller's completion minutes of today (up to the next local midnight); `left = max(0, budget − used)`. Answer: `{ day, budget, used, left, chores, later }`; each entry has the chores-list shape plus `due` and `priority`, never `previous` or `applied`.
- `api/src/dates.js`, `api/src/recurrence.js`: `DAY_MS` exported once and reused.
- Tests: `api/test/plan.test.js` (T1–T3), `api/test/me.test.js` (T4–T6), `api/test/plan-api.test.js` (T7–T9).
- About 228 changed production lines in 9 files; no new dependency; no web UI in this task.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Results at the tested commit: API 143 passed, web 71 passed, lint clean, web build passes.

Manual checks against the emulators with the seeded `demo-apartment` household (task-testing, round 1):

- Plan without a budget → 200, `day` local, `budget` 30; the candidates are exactly the caller's and the pool's today/overdue chores; packed minutes ≤ `left`, `later` chores larger than the minutes still free.
- `PATCH /api/me` with seven days plus `role` → 200, `role` dropped, membership kept; the plan then uses Sunday's 45.
- Invalid budgets (nine kinds), `{}`, `{ role }`, malformed JSON → 400, profile unchanged; no profile → 404; no or bad token 401, outsider 403, unknown household 404.
- Completing a planned 5-minute chore → `used` +5, `left` −5, the chore leaves the plan; an all-zero budget → no chores, every candidate in `later`; another member sees only their own and pool chores.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 3 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- recovery-mode: spread a large backlog realistically over several days (brief v2).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01KuBRnxz5WTzmf9mVepyuSJ
