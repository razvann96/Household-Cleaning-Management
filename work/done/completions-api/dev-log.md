---
task: completions-api
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: completions-api

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Bounded next-day search"

- Commit: `04f3802` fix(recurrence): bound the next due day search to 731 days
- Changes: `api/src/recurrence.js`: `rrule` import, `RRule` and `dayOf` removed; `nextOccurrenceDay` rewritten as in the plan; `firstRuleDay` now calls the private `searchRuleDay` (the old loop); new `wholePeriodStart`, `mondayOf`, `periodsBetween`; `SEARCH_DAYS` with `TODO(TD-completions-api-1)`. `api/test/recurrence.test.js`: T13–T15 plus a BYSETPOS test, a `nextDay` helper
- Decisions: `periodsBetween` for DAILY/WEEKLY uses `Math.round` on UTC-midnight differences (exact multiples, rounding only guards floats)
- Tests: T13 (Monday rule done Sunday; done before `since` returns `since`, also for `WEEKLY;BYDAY=MO,FR;BYSETPOS=1`; `FREQ=WEEKLY` since Monday done Thursday → next Monday); T14 (`YEARLY;INTERVAL=99` → null, fast); T15 (23 shapes against `rrule` with `dtstart` = `since` and the real INTERVAL, completion days `since` + 0, 3, 9, 30; WEEKLY+BYSETPOS results in the anchor's week skipped); extra: `MONTHLY;BYDAY=FR;BYSETPOS=-5` since 2027-01-01 → 2027-04-02
- Review focus: the termination of the `while` loop in `nextOccurrenceDay` (each off-phase pass moves `from` past the found day's period); `periodsBetween` per FREQ against rrule's INTERVAL counting; the expected-value cap in T15
- Deviation from the plan: (1) T15 caps `rrule`'s result at the search window (`day` + 732): `YEARLY;BYMONTH=2;BYMONTHDAY=29` since 2028-02-29 has its next day in 2032, so the code answers null as R11 requires; recorded as TD-completions-api-1. (2) T15 compares 22 of the 23 shapes: `rrule` 2.8.1 has a bug for a negative BYSETPOS beyond the set (`iter/poslist.js`: `tmp.slice(daypos)[0]` picks the first Friday of a month with four). That shape gets its own test with the RFC 5545 answer, which `firstRuleDay` already followed. Impact: `nextDueAt` for that shape changes from rrule's wrong day to the right one; no catalog or seed rule uses it

## Increment 2: plan step "2. Shared day check"

- Commit: `dd373c4` refactor(chores): export the real-day check
- Changes: `api/src/validation/chores.js`: new exported `isDay(text)`; `checkDueOn` calls it, same message and range
- Decisions: none
- Tests: existing `chores-validation.test.js` and the chore write tests (dueOn) pass unchanged
- Review focus: the order of the checks in `isDay` (`Date.parse` NaN before `addDays`, which throws a RangeError on an impossible month)
- Deviation from the plan: none

## Increment 3: plan step "3. Body parser"

- Commit: `a42a604` feat(completions): validate the completion body
- Changes: `api/src/validation/completions.js`: new `parseCompletionBody(body, { today })` with `checkStatus`, `checkOn`, `checkMinutes`, `checkUntil`, through `collect`
- Decisions: `checkMinutes` returns `{}` when absent, so `collect` leaves `minutes` out and the builder applies the chore's default
- Tests: through the HTTP tests of increment 6 (T5, T7, T10, T12)
- Review focus: `minutes` and `until` are only checked for their statuses; `on` and `until` ranges (day keys compare as strings)
- Deviation from the plan: none

## Increment 4: plan step "4. Pure builder"

- Commit: `4c7c959` feat(completions): build a completion and its schedule changes
- Changes: `api/src/completions.js`: new `buildCompletion`, private `minutesFor`, `scheduleFor`
- Decisions: the R6 comment also says that a late `postponed` ignores `until` (critique suggestion)
- Tests: through the HTTP tests of increment 6 (T1–T4, T6, T8, T11)
- Review focus: `doneAt` (today the real instant, else local noon); `on < lastDay` uses the day of `lastDoneAt` in the household's zone
- Deviation from the plan: none

## Increment 5: plan step "5. Store transaction"

- Commit: `997431d` feat(completions): store a completion in one transaction
- Changes: `api/src/db/households.js`: `FieldValue` import; new `createCompletion` (reads household, chore, completion; then `tx.create`, `tx.update` only for non-empty changes, the stats `set` with merge only when minutes > 0); private `toCompletionRecord`
- Decisions: none
- Tests: through the HTTP tests of increment 6 (T1, T9)
- Review focus: reads before writes (DATA-5); `tx.create` on the deterministic ID; `toCompletionRecord` never returns `previous` (API-9); the uid as a map key
- Deviation from the plan: none

## Increment 6: plan step "6. Route"

- Commit: `25c48e5` feat(completions): add the chore completion endpoint
- Changes: `api/src/routes/households.js`: imports; `POST /:householdId/chores/:choreId/completions`. `api/test/completions-api.test.js`: new, T1–T12
- Decisions: none
- Tests: T1 done (201, `Location`, response completion without `previous`, schedule, `due`, stored `previous`, month minutes); T2 partial (15 of 30); T3 skipped (nextDueAt +7, lastDoneAt kept, 0 minutes); T4 postponed default tomorrow; T5 `until` today/yesterday/+31 → 400, nothing written; T6 `on` yesterday → local noon, schedule from it; T7 `on` tomorrow/−8 → 400; T8 a day before `lastDoneAt` records only; T9 repeat → 409, completion, chore and minutes unchanged; T10 minutes 45 stored, 601 and "x" → 400; T11 one-off (also with `nextDueAt` null) → null; T12 bad status 400, unknown chore 404, no token 401, outsider 403, nothing written
- Review focus: validation before any read; `by` from the token and `members`; the 404/409 mapping; the `Location` path
- Deviation from the plan: none

## Increment 7: plan step "7. Dependency"

- Commit: `f004f04` chore(api): move rrule to the development dependencies
- Changes: `api/package.json`, `api/package-lock.json`: `rrule` from `dependencies` to `devDependencies`, same version (2.8.1)
- Decisions: none
- Tests: full suite; no file in `api/src` imports `rrule`
- Review focus: D37 changes (task-doc-updates records it)
- Deviation from the plan: none

## Increment 8: comments in `validation/rrule.js`

- Commit: `e1a4cbf` docs(rrule): update comments after removing rrule from the source
- Changes: `api/src/validation/rrule.js`: the header and the `toParts` comment no longer say that `rrule` reads the rule or INTERVAL; comments only
- Decisions: none
- Tests: none (comments only)
- Review focus: none
- Deviation from the plan: an eighth file, not in the plan. Why: the old comments were false once `nextOccurrenceDay` read INTERVAL and no source imported `rrule`. Impact: 4 comment lines, no behaviour change

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 119 passed, 0 failed |
| lint: `npm --prefix api run lint` | no problems |
| `rrule` imports in `api/src` | none |

## Size

Deviation from the plan (estimate about 280 lines). `api/src` gains 274 code lines, 42 comment lines and some blank lines, and loses 26 lines, in 7 source files plus `package.json`. The code fits the budget of about 300 changed lines; the code plus comments is about 340. Why: the comments explain the rrule-compatible phase logic and the R6 rule. Impact: the user accepted the size on 2026-12-06; nothing was trimmed.

## Notes for testing

- Start the emulators and the API (`npm --prefix api run emulators`, `npm --prefix api run dev`), seed the demo (`npm --prefix api run seed`) and get a token (`npm --prefix api run token`).
- `POST /api/households/<id>/chores/<choreId>/completions` with `{ "status": "done" }`; also `partial`, `skipped`, `postponed` (with `until`), and `on` up to 7 days back.
- A second POST for the same chore and day answers 409. The month's minutes are in `households/<id>/stats/<YYYY-MM>` (Emulator UI); the demo seed writes no `stats`.
