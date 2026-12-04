---
task: seed-data
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: seed-data

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Dependencies"

- Commit: `f2af7f2` chore(api): add rrule and @faker-js/faker
- Changes: `api/package.json`: `rrule` ^2.8.1 (runtime), `@faker-js/faker` 10.6.0 exact (dev); `api/package-lock.json`: generated
- Decisions: none
- Tests: none; the default-import check (`typeof r.RRule` = `function`) passed
- Review focus: Faker is pinned exactly (no `^`), rrule is not
- Deviation from the plan: none

## Increment 2: plan step "2. Calendar-day helpers in dates.js"

- Commit: `ec8a8e6` feat(api): add calendar-day helpers addDays and startOfDay
- Changes: `api/src/dates.js`: `addDays`, `startOfDay` and the private `zoneOffset`
- Decisions: `zoneOffset` truncates the instant to whole seconds, because the formatted parts have no milliseconds
- Tests: covered by T1/T2 (increment 3); the existing `dates.test.js` passes
- Review focus: the offset re-read in `startOfDay` on a summer-time change day
- Deviation from the plan: none

## Increment 3: plan step "3. recurrence.js"

- Commit: `a337c37` feat(api): compute the next due date for elastic and fixed recurrences
- Changes: `api/src/recurrence.js`: `nextDueAt` for elastic and fixed rules, floating `dtstart` with `.after()`; `api/test/recurrence.test.js`: new
- Decisions: none
- Tests: T1 weekly Monday rule before and after the 25 October change (EEST, EET); T2 elastic 7 days across the change. Also run with `TZ=America/New_York`: same results, so no dependence on the machine's zone
- Review focus: no `tzid` in the rule; an unknown type throws
- Deviation from the plan: none

## Increment 4: plan steps "4. Generator" and "5. History"

- Commit: `c09d62d` feat(api): generate the demo households with 60 days of history
- Changes: `api/src/seed/households.js`: `generateDemoHouseholds`, members, rooms, chores, fixed rules; `api/src/seed/history.js`: `buildHistory`, completions, `lastDoneAt`, `nextDueAt`; `api/src/routes/households.js`: `export const ID_PATTERN` (from step 8, needed by T4); `api/test/seed-generate.test.js`: new
- Decisions: `TIME_ZONE` and the seeded `faker` are passed to `buildHistory` rather than imported, to avoid a circular import between the two files. For fixed chores `nextDueAt` is the loop's first occurrence from today on, which equals `nextDueAt(recurrence, lastDoneAt)`. `doneAt` = local midnight + 08:00 to 21:59 (minute precision)
- Tests: T3 two runs with the same `NOW` are `deepEqual`; T4 both recurrence types, every fixed rule gives a next date, titles and room copies, `choreCount`, `lastDoneAt` = latest done/partial `doneAt`, all four statuses, every `doneAt` in `[NOW − 60 days, NOW)`, every ID matches `ID_PATTERN`
- Review focus: `elasticDays` (backwards from the due offset, jitter); `withFixedRules` counters (2nd, 4th... weekly and monthly chores); faker call order decides the output, so any reordering changes the data (T3 still passes)
- Deviation from the plan: steps 4 and 5 in one commit (the generator calls `buildHistory`); the `ID_PATTERN` export moved here from step 8 (impact: none on behaviour). The latest completion of a fixed chore is `done` or `partial`, like an elastic chore's, where Step 5 says `done` (impact: none on `lastDoneAt` or `nextDueAt`). The two files are 254 lines against about 160 planned, which puts the task over budget; the user accepted it (see Budget)

## Increment 5: plan step "6. Storage: replaceHousehold"

- Commit: `c6e1efc` feat(api): add replaceHousehold to the household store
- Changes: `api/src/db/households.js`: `MAX_BATCH`, `replaceHousehold` (recursive delete, then chunks of 500); `api/test/seed-store.test.js`: new
- Decisions: the store method takes the generator's record shape (`{ id, household, rooms, chores, completions }`) and returns the three counts
- Tests: T6 1 household + 1 room + 1 chore + 501 completions = 504 writes in two batches; returns the counts and 501 completions are stored
- Review focus: batches are not atomic together; the next run repairs a failed one by deleting first
- Deviation from the plan: none

## Increment 6: plan step "7. Command"

- Commit: `d0779f5` feat(api): add the demo seed command
- Changes: `api/src/seed/demo.js`: `seedDemo` with the emulator-host guard and the `demo-` project guard, then generate and write; `api/src/seed/cli.js`: entry point; `api/test/seed-guard.test.js`, `api/test/seed-demo.test.js`: new
- Decisions: the host guard also rejects a blank value (`trim()`); the second guard prints the project ID it got
- Tests: T5 no emulator host → 1, error logged, no households in `demo-seed-guard`; plus a `demo-`-prefix check (exit 1, no `getDb`). T7 two runs with the same `NOW`: the stored counts equal the generator's, `other` and its room are unchanged. T8 `GET /households/demo-apartment` (name, zone, owner, 3 members) and `GET .../chores` with `overdue`, `today` and `upcoming`
- Review focus: both guards run before `getDb` (DATA-7); `ro.json` imported from `web/`
- Deviation from the plan: the extra prefix test in T5's file (TEST-3: an error case that protects data)

## Increment 7: plan step "8. Scripts, ignore, export"

- Commit: `8cbf0d0` chore(api): add the seed script and keep the emulator data between runs
- Changes: `api/package.json`: `seed` script, `emulators` with `--import=../emulator-data --export-on-exit`; `.gitignore`: `emulator-data/`
- Decisions: the old `.emulator-data/` line stays (it may cover existing local folders)
- Tests: manual R13 check, below
- Review focus: `test` script unchanged, so the test emulators stay in memory
- Deviation from the plan: none. Risk checked: `--import` with a missing `emulator-data/` starts normally

## Increment 8: placeholder marker

- Commit: `39ab2d2` chore(api): mark the demo member uids as a placeholder
- Changes: `api/src/seed/households.js`: `TODO(TD-seed-data-1)` comment
- Decisions: none
- Tests: T3/T4 rerun
- Review focus: none
- Deviation from the plan: none

## Budget

The task is over the line budget: 409 changed production lines (budget about 300; plan estimate 295) in 10 files. The generator files came to 254 lines against about 160 planned, because Prettier at 80 columns spreads calls over several lines and the files carry why-comments; the logic is as planned. The user accepted the overrun on 2026-12-04 rather than trimming or splitting the task.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 41 passed, 0 failed; web 46 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

## Notes for testing

- Create `api/.env` from `api/.env.example` (it has `FIREBASE_PROJECT_ID=demo-household-cleaning` and `FIRESTORE_EMULATOR_HOST`). Run `npm --prefix api run emulators`, then `npm --prefix api run seed`: it prints `demo-apartment: 7 rooms, 56 chores, … completions` and `demo-studio: 4 rooms, 32 chores, … completions` (completion counts depend on the day).
- Checked during development, with no `api/.env` on this machine: `node src/seed/cli.js` with the variables inline (exit 0, both count lines), then `firebase emulators:export ../emulator-data`, then a restart with `npm run emulators`: the import loaded `demo-apartment`; `git status` does not list `emulator-data/`.
- Not checked, left for testing: `npm --prefix api run seed` through the script and `.env`; `--export-on-exit` on Ctrl+C on Windows ("Terminate batch job?": answer `N`); `demo-studio` and the `catalog*` collections after a restart (the catalog was not seeded).
- Without `FIRESTORE_EMULATOR_HOST` the command prints the DATA-7 error and exits 1.
- The web app needs `VITE_DEMO_HOUSEHOLD_ID=demo-apartment` (or `demo-studio`) to show the seeded rooms.
