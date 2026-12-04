---
task: seed-data
artifact: pr
branch: seed-data
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/9
---

# feat(api): seed the emulator with two demo households

## Summary

One command, `npm --prefix api run seed`, fills the Firestore emulator with two realistic demo households (`demo-apartment` with 3 members, `demo-studio` with 1): Romanian room and chore names from the catalog, elastic and fixed (iCal RRULE) recurrence, and 60 days of completions. The emulator now keeps its data between sessions.

## Changes

- `api/src/dates.js`: calendar-day helpers `addDays` and `startOfDay` in a time zone
- `api/src/recurrence.js`: `nextDueAt` for elastic rules (last done + `everyDays`) and fixed RRULE rules (next occurrence by calendar day in the household's zone), built on `rrule`
- `api/src/seed/households.js`, `api/src/seed/history.js`: pure generator with a fixed Faker seed (`fakerRO`); members, rooms with `choreCount`, chores, completions (done, partial, skipped, postponed), `lastDoneAt` and `nextDueAt`
- `api/src/db/households.js`: `replaceHousehold` deletes a household recursively and writes it again in batches of at most 500
- `api/src/seed/demo.js`, `api/src/seed/cli.js`: the command; refuses to run without `FIRESTORE_EMULATOR_HOST` (DATA-7) or with a project ID that does not start with `demo-`
- `api/package.json`: `rrule` (runtime), `@faker-js/faker` 10.6.0 (dev, pinned), the `seed` script; `emulators` now uses `--import=../emulator-data --export-on-exit`
- `.gitignore`: `emulator-data/`
- Tests: `recurrence`, `seed-generate`, `seed-store`, `seed-guard`, `seed-demo`

Budget: 409 changed production lines in 10 files, over the ~300 line budget; accepted by the user on 2026-12-04 (see `dev-log.md`).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (from `test-report.md`):

1. Create `api/.env` from `api/.env.example`, run `npm --prefix api run emulators`, then `npm --prefix api run seed` twice: both runs print `demo-apartment: 7 rooms, 56 chores, … completions` and `demo-studio: 4 rooms, 32 chores, … completions` and exit 0; other households stay untouched.
2. Without `FIRESTORE_EMULATOR_HOST`, the command prints the DATA-7 error and exits 1.
3. With `npm --prefix api run dev`, `GET /api/households/demo-apartment/chores` returns chores with `overdue`, `today` and `upcoming` values.
4. Stop the emulators with Ctrl+C (data is exported to `emulator-data/`, which git ignores), start them again: the demo households and the catalog are still there.
5. In the web app, set `VITE_DEMO_HOUSEHOLD_ID=demo-apartment` to see the seeded rooms.

Known limitations: `npm run seed` hangs with no output when the emulator host is set but the emulators are not running (stop with Ctrl+C); Faker sometimes adds a title that does not fit the first name (`Dra Darius Lazar`).

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- TD-seed-data-1: the demo member uids (`demo-apartment-1`…) have no Auth emulator user and no `users/{uid}` profile; removed by `auth-api`

## Follow-ups

- None
