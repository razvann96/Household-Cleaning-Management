---
task: chores-fixed-rules
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: chores-fixed-rules

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

Each step's tests are in that step's commit, so every commit stays green (GIT-3): Step 1 has T1 and T2, Step 2 has T3 and T7, Step 3 has T4 to T6, and Step 4 has T8. Step 5, the full commands, has no commit of its own.

## Increment 1: plan step "1. Allow-list (`validation/rrule.js`)"

- Commit: `7b19429` feat(chores): add the repeat-rule allow-list
- Changes: `api/src/validation/rrule.js`: new; `parseRule` with the helpers `splitParts`, `toParts` and `numbers`, the `PARTS` checks and `MAX_RULE_LENGTH` 200
- Decisions: the regex for a part is the constant `PART`. The rule that BYSETPOS needs BYDAY, BYMONTHDAY or BYMONTH is checked after the value checks.
- Tests: T1 (`rrule-validation.test.js`): six allowed rules, plus the typed parts of `FREQ=MONTHLY;BYDAY=-1FR`. T2: 13 refused inputs. The 201-character rule is otherwise valid (`BYMONTHDAY=1,1,…`), so only the length check refuses it.
- Review focus: `splitParts` uses `Object.hasOwn` against `PARTS` (prototype names). An ordinal BYDAY is accepted only with MONTHLY or YEARLY. `NUMBER` refuses `+`, leading zeros and `0`.
- Deviation from the plan: none

## Increment 2: plan step "2. `recurrence.js`"

- Commit: `aaae198` feat(chores): find the first day of a fixed rule and count from since
- Changes: `api/src/recurrence.js`:
  - `nextDueAt` passes the whole recurrence.
  - `nextOccurrenceDay({ rule, since }, day)` sets dtstart to `since ?? day` and calls `.after(floating(day))`.
  - New: `floating`, `dayOf`, `WEEKDAYS`, `DAY_MS`, `daysInMonth`, the exported `firstRuleDay`, `withDefaults`, `periodStart`, `periodEnd`, `daysBetween`, `pickPositions`, `selects`, `monthDayMatches` and `isNth`.
- Decisions:
  - The helper `toDay` is named `dayOf`, so it does not clash with the `toDay` parameter (critique suggestion).
  - `daysIn(date, "month" | "year")` became `daysInMonth`, and `isNth` computes the length of the year inline.
  - I checked mixed plain and ordinal BYDAY against `rrule`: `FREQ=MONTHLY;BYDAY=MO,1FR` gives `null` (363 ms), so `rrule` intersects the two filters. `selects` does the same. BYMONTHDAY values remain alternatives (a union).
- Tests:
  - T3 (`recurrence.test.js`): `firstRuleDay` equals `rrule`'s first day (INTERVAL forced to 1) on 18 rules from three start days, 54 cases.
  - T3 adds three rules to the plan's list: `FREQ=YEARLY` and `FREQ=YEARLY;BYMONTHDAY=15` (whether the fill-in applies) and `FREQ=MONTHLY;BYDAY=FR,1FR` (the BYDAY intersection; a union would give 2026-12-11 rather than 2027-01-01).
  - The T3 comment is corrected: `BYMONTH=3,6;BYSETPOS=2` from 12-31 gives `null` for both (critique suggestion).
  - T7: with `type: "fixed"` (critique suggestion), every other Monday from `since` 2026-12-14, after 12-14, 12-20 and 12-27, gives local midnight on 12-28.
- Review focus:
  - `isNth` counts from the end when `n` < 0, and counts in the year only for YEARLY without BYMONTH.
  - `periodEnd` for WEEKLY is the next Sunday, or the start day itself when that is a Sunday.
  - `pickPositions` uses `days.at(position)` for a negative position.
  - The loop bound is `start <= toDay`.
- Deviation from the plan: three extra T3 rules (above); there is no impact on the code.

## Increment 3: plan step "3. `validation/chores.js`"

- Commit: `26e92db` feat(chores): accept custom fixed repeat rules on chore POST
- Changes: `api/src/validation/chores.js`:
  - New: `RULE_ERROR` and `checkFixedRule`.
  - `checkRecurrence(recurrence, { start, today })` now has a `fixed` branch. The TODO is removed, and the fallback message reads "Must be an elastic, fixed or one-off recurrence".
  - `parseCreateChoreBody` computes `dueOn` before `collect` and passes `start: dueOn.value ?? today`.
- Decisions: none
- Tests:
  - T4 (`chores-validation.test.js`) replaces the placeholder test and keeps its elastic `everyDays: 0` half (critique suggestion, TEST-7). It checks `since` 12-14 from `dueOn` 12-09, `FREQ=WEEKLY` giving `since` = today, that a client `since` and extra keys are dropped, and that `FREQ=HOURLY` names only `recurrence`.
  - T5: the 29 February rule gives 2028-02-29; 30 February is refused; 29 February from `dueOn` 2028-03-01 is refused.
  - T6: three rules that never match, each answering the "no day in the next 730 days" message (so the refusal comes from the search, not from `parseRule`), all in under 1 s.
- Review focus: an invalid `dueOn` falls back to `today` as the search start. At this commit alone, a fixed chore's `nextDueAt` was still `dueOn ?? today`; Increment 4 fixes that.
- Deviation from the plan: T4 and T5 use the file's existing `TODAY` 2026-12-05 (a Saturday) rather than 2026-12-06. The expected values do not change (critique suggestion).

## Increment 4: plan step "4. `buildNewChore`"

- Commit: `0af9cb9` feat(chores): make since the first due day of a fixed chore
- Changes: `api/src/catalog/build.js`: `nextDueAt` comes from `fields.recurrence.since ?? dueOn ?? today`, and the comment is updated
- Decisions: none
- Tests: T8 (`chores-write.test.js`): POST of `FREQ=WEEKLY;BYDAY=MO` with a client `since` returns 201. The response and the stored document (read through `householdRef`) both have `recurrence` `{ type, rule, since: "2026-12-07" }` and `nextDueAt` = local midnight on 12-07, and `due` is `upcoming`.
- Review focus: `since` is a day key, so `startOfDay` gives local midnight in the household's zone.
- Deviation from the plan: none

## Increment 5: plan step "5. Tests": negative BYSETPOS in T3

- Commit: `fd4c1c2` test(chores): compare negative BYSETPOS with rrule
- Changes: `api/test/recurrence.test.js`: two more T3 rules
- Decisions: none
- Tests:
  - T3 now has 20 rules (60 cases).
  - `FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1` is the last weekday of the month.
  - `FREQ=MONTHLY;BYDAY=FR;BYSETPOS=-5` is out of range in December 2026, which has four Fridays. Both `rrule` and `pickPositions` skip that month and give 2027-01-01.
- Review focus: none
- Deviation from the plan: two extra T3 rules; there is no impact on the code.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 93 passed, 0 failed; web 71 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| `TD-chores-write-api-1` in `api/src` | no match |

Size: 276 insertions and 14 deletions in 4 production files, about 290 changed lines. That is above the plan's estimate of 145 (Prettier line wrapping, comments and small helpers) but within the 300-line budget. No new dependency.

## Notes for testing

- Start the emulators and the API (`AGENTS.md`), then POST `/api/households/:id/chores` with `recurrence: { "type": "fixed", "rule": "FREQ=MONTHLY;BYDAY=-1FR" }`. Expect 201, with `recurrence.since` = the last Friday on or after today (or `dueOn`), and `nextDueAt` = local midnight of that day.
- Refusals return 400 with `fields.recurrence`. `FREQ=HOURLY`, `FREQ=WEEKLY;COUNT=3` and `RRULE:FREQ=WEEKLY` fail the rule check. `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30` gets "no day in the next 730 days", and should answer at once.
- A client `since` is ignored, and the server computes it.
- `README.md` (line 219) and `docs/TECH_DEBT.md` still describe the old placeholder message; task-doc-updates updates them.
