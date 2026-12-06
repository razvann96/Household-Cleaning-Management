---
task: daily-plan-api
artifact: dev-log
plan_version: 3
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: daily-plan-api

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Validation"

- Commit: `46cf718` feat(me): parse the time budget body
- Changes: `api/src/validation/users.js`: new; `WEEKDAYS` (getUTCDay order), `checkTimeBudget` (private), `parsePatchMeBody` through the shared `collect`
- Decisions: none; the plan's snippet, formatted by Prettier
- Tests: none of its own (unused until step 3); T4, T5 cover it through the route
- Review focus: the checker rebuilds the map from `WEEKDAYS`, so an extra key fails (`keys.length`) and no input object is stored (SEC-9); `Object.hasOwn` refuses inherited names
- Deviation from the plan: none

## Increment 2: plan step "2. Profile store"

- Commit: `ca52f0d` feat(me): store a profile's time budget
- Changes: `api/src/db/users.js`: `toProfile` adds `timeBudget` only when set; new `updateProfile(uid, changes)` in one transaction, null without writing when the document is missing
- Decisions: none
- Tests: none of its own; T4–T6 cover it through the route; the existing `me.test.js` `deepEqual` checks still pass, so an unset budget stays absent
- Review focus: `tx.update` with a map value replaces the stored map (DATA-6), so a PATCH never leaves stale days
- Deviation from the plan: none

## Increment 3: plan step "3. PATCH /api/me"

- Commit: `ba6dc69` feat(me): add PATCH /api/me for the time budget
- Changes: `api/src/routes/me.js`: `PATCH /`, parse (400 `Invalid profile`), then `updateProfile` (404 / 200); `api/test/me.test.js`: users `BUDGETER` and `NO_PROFILE`, `call(method, token, body)` with an optional JSON body, three tests
- Decisions: the test helper gains an optional third argument, so the existing calls are unchanged; two dedicated uids keep the new tests independent of the order of the others (TEST-4)
- Tests: T4 valid budget plus an unknown `role` → 200, `timeBudget` returned, `role` neither returned nor stored, GET equals the PATCH answer; T5 `mon: 700` and six days → 400 `fields.timeBudget`, `{}` → 400 `fields.body`, stored document unchanged; T6 no profile → 404, document still missing
- Review focus: validation runs before any read, so an invalid body answers 400 even without a profile (plan Step 3)
- Deviation from the plan: none

## Increment 4: plan step "4. Today's completions"

- Commit: `2358c9e` feat(plan): list a household's completions between two instants
- Changes: `api/src/db/households.js`: `listCompletionsBetween(householdId, from, to)`, two range filters on `doneAt`, mapped by `toCompletionRecord`
- Decisions: none
- Tests: none of its own; T7 covers the window (completions on both sides of local midnight)
- Review focus: only one field carries ranges, so no composite index is needed
- Deviation from the plan: none

## Increment 5: plan step "5. Plan logic"

- Commit: `3ac204c` feat(plan): rank and pack the due chores into the time budget
- Changes: `api/src/dates.js`: `export const DAY_MS`; `api/src/recurrence.js`: imports `DAY_MS`, local copy removed; `api/src/plan.js`: new, pure `periodDays`, `rankChores`, `packChores`, `buildPlan` (private `daysLate`, `byRank`); `api/test/plan.test.js`: new
- Decisions: ranked entries are `{ chore, late, priority }` (the shape `byRank` reads); `packChores` unwraps them to `{ ...chore, priority }`, so `late` never reaches the response. The fallback period 7 is a named constant `FALLBACK_PERIOD`, used for once, unknown types and an unparsable rule
- Tests: T1 `periodDays` for weekly with two days (3.5), monthly interval 2 (60), elastic 10, once (7); T2 7-day before 30-day chore at 3 days late, and a tie in priority ((0+1)/7 vs (1+1)/14) broken by the later chore; T3 left 20 with 15, 10, 5 → `chores` 15, 5, `later` 10, entries carry `priority` and no `late`
- Review focus: `buildPlan` reads the weekday from the day key at UTC midnight, not from `now`; `minutes ?? 0` in `used`; pool chores have `assignee` null or missing
- Deviation from the plan: none

## Increment 6: plan step "6. Plan route"

- Commit: `a272887` feat(plan): add GET /api/households/:householdId/plan/today
- Changes: `api/src/routes/households.js`: imports `addDays`, `startOfDay`, `buildPlan`; router takes `userStore`; `GET /:householdId/plan/today` after the chores list; `api/src/app.js`: passes `userStore`; `api/test/plan-api.test.js`: new
- Decisions: `req.user.uid` read once into `uid`; no other caller of `createHouseholdsRouter` exists (checked with grep)
- Tests: T7 at `now` 2026-12-04T22:30Z (Saturday 00:30 in Bucharest): `day` 2026-12-05, `budget` 90 (Saturday, not the UTC Friday's 10), `used` 15 (the caller's 22:10Z completion; the other member's and the caller's 21:30Z one of yesterday excluded), `left` 75, `chores` exactly the 20 and 30 min chores, `later` the 120 min one, assigned-to-other, upcoming and never-due chores absent, entries with the listed fields and no `previous`/`applied`; T8 profile without budget → 30; T9 outsider 403, no token 401
- Review focus: the window ends at the next local midnight (`startOfDay(addDays(day, 1))`), not +24 h; one `now()` per request; `requireMember` guards `:householdId` (401 → 404 → 403)
- Deviation from the plan: none

Plan step 7 (README curl examples) belongs to task-doc-updates; `README.md` is unchanged.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 143 passed, 0 failed |
| lint: `npm --prefix api run lint` | no problems |

The web part is unchanged, so its tests were not rerun (plan, Tests).

Size: 228 changed lines of production code in 9 files (`git diff --stat 18055c7..HEAD -- api/src`), no new dependency.

## Notes for testing

- Start the emulators (`npm --prefix api run emulators`), then `npm --prefix api run seed` and the API (`npm --prefix api run dev`, with `api/.env` from the example); get a demo member's token with `npm --prefix api run --silent token -- demo-apartment-1`. Then `PATCH /api/me` with all seven days (`mon`…`sun`, 0–600) and `GET /api/households/demo-apartment/plan/today`.
- The plan uses the household's time zone for "today" and for the weekday of the budget; without a budget it is 30 minutes.
- `used` counts every completion of the caller today, of any status (skipped and postponed record 0 minutes).
- A pool chore appears in every member's plan (out of scope).
