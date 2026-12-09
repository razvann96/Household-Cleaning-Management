---
task: calendar-view
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: calendar-view

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Export a day-key next rule day"

- Commit: `94c845a` refactor(recurrence): export nextOccurrenceDay for the calendar
- Changes: `api/src/recurrence.js`: `nextOccurrenceDay` is exported; its comment names the calendar as the caller
- Decisions: none
- Tests: none new; `recurrence.test.js` already covers `nextOccurrenceDay` through `nextDueAt`
- Review focus: none; behavior unchanged
- Deviation from the plan: the function itself is exported instead of a `nextRuleDay` wrapper (critique suggestion). Why: one name for one function, one line less. Impact: `calendar.js` imports `nextOccurrenceDay`

## Increment 2: plan step "2. Query parser"

- Commit: `56e3959` feat(calendar): parse and bound the calendar range query
- Changes: `api/src/validation/calendar.js`: new `parseCalendarQuery(query, today)` and `MAX_CALENDAR_DAYS = 42`, as the plan's snippet, with braces
- Decisions: the comment above the window constants says why the window exists (years past 9999 and year 0000)
- Tests: T2 and T2b are HTTP tests and came with increment 4, once the route existed
- Review focus: `from`/`to` checked separately first, so the range checks only compare two valid days
- Deviation from the plan: none

## Increment 3: plan step "3. Projection"

- Commit: `21bbce7` feat(calendar): project chores' due days over a range of days
- Changes: `api/src/calendar.js`: new pure `projectDue` and `withDay`, with private `choreDays`, `elasticDays`, `fixedDays`, `pickFields`, `byDayThenId`; `api/test/calendar.test.js`: new
- Decisions: a refused rule is skipped by checking `parseRule(rule) === null` before the loop instead of catching the error `nextOccurrenceDay` throws (same result, no try/catch); an unknown recurrence type gives no days; `assignee` defaults to `null`, as the API returns it elsewhere
- Tests: T3 (elastic 7 days: D, D+7, D+14; from D+10 only D+14; the entry's keys are exactly the R3 fields), T4 (weekly Monday rule: both Mondays of 14 days), T5 (once on D only; `nextDueAt: null` and `FREQ=HOURLY` give nothing), T6 (elastic 3 days overdue since yesterday: today with `overdue: true`, then today+3 and today+6 without it, nothing before today although `from` is today−5)
- Review focus: the `fixedDays` loop terminates because `nextOccurrenceDay` always returns a day strictly after the cursor; the cursor starts at `max(start, firstDay − 1)` with `since` anchored to `start` when missing; `elasticDays` skip arithmetic on UTC-midnight day keys
- Deviation from the plan: none

## Increment 4: plan step "4. The route"

- Commit: `56b9c17` feat(calendar): add GET /households/:householdId/calendar
- Changes: `api/src/routes/households.js`: imports and the `GET /:householdId/calendar` route after `plan/today`, as the plan's snippet; `api/test/calendar-api.test.js`: new
- Decisions: none beyond the plan
- Tests: T1 (200 with `from`, `to`, `timezone`, `today`, the exact due entry and due days D+1, D+8, D+15; `NOW` 00:30 Bucharest while UTC is the day before), T2 (`2026-02-30`, reversed range, 43 days, repeated `from` → 400 with the named field), T2b (`9999-12-01..9999-12-31` → 400 `fields.to`, `0000-01-01` → 400 `fields.from`, both answer), T7 (a completion at 23:30 local yesterday is in `done` with `day` = yesterday; one 10 days ago, before `from`, is not), T8 (outsider 403, no token 401)
- Review focus: the query is parsed before any chore or completion read (SEC-9); each read is skipped when its part of the range does not exist; the completion window ends at the local midnight after `min(to, today)`
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 188 passed, 0 failed; web 241 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

After increment 1, one API run failed only `GET /api/health/ready returns 200` (3 s timeout on the first Firestore call, KI-firestore-connection-1); the final run passed it.

## Notes for testing

- Start the emulators, `run seed` and the API (`npm --prefix api run dev`); call `GET /api/households/demo-apartment/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD` with a member's token (plan, Tests: manual check).
- Range limits: at most 42 days, `from` at most 365 days before today and `to` at most 730 days after it. The 365/730 window is beyond R2's list; the page task (`calendar-view-ui`) must keep within it.
- Production code: 183 added and 2 removed lines in 4 files (plan estimate about 140); within the budget.
