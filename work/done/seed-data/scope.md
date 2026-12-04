---
task: seed-data
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: seed-data
roadmap_item: seed-data
---

# Scope: Demo seed data

## Goal

One command fills the emulator with two realistic demo households (members, rooms, appliances, chores with elastic and fixed recurrence, 60 days of completions), so the Rooms pages and the later tasks work on believable data without hand-written documents; the emulator keeps its data between sessions.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `npm --prefix api run seed` writes the households `demo-apartment` (2–3 room template, 3 members) and `demo-studio` (studio template, 1 member) | Given the emulators, when the command runs, then both documents exist and it prints the counts per household and exits 0 |
| R2 | The command refuses to write when `FIRESTORE_EMULATOR_HOST` is unset (DATA-7) | Given no emulator host, when it runs, then it prints an error, writes nothing and exits 1 |
| R3 | A household holds `name`, `timezone` (`Europe/Bucharest`), `ownerId`, `members` (uid → Faker `fakerRO` name and role), `memberIds` | Given a seeded household, when `GET /api/households/demo-apartment` is called, then it returns the name, time zone, owner and members |
| R4 | Rooms come from the catalog template, with Romanian names from `web/src/i18n/locales/catalog/ro.json`, appliances as `{ type, name }` and a correct `choreCount` | Given the seed, when the rooms are listed, then each room has its Romanian name and `choreCount` equals the number of its chores |
| R5 | Chores are the template's default chores, with the Romanian title, the room copy, the appliance, minutes, effort, importance, notify and an assignee (a member uid or `null` for the shared pool) | Given the seed, when the chores of a room are listed, then each has a Romanian title and its room's `{ id, name }` |
| R6 | Most chores keep the catalog's elastic rule; a few weekly or monthly ones get `{ type: "fixed", rule: "<RRULE>" }` (for example `FREQ=WEEKLY;BYDAY=MO`) | Given the seed, when the chores are read, then both recurrence types are present and every fixed rule parses |
| R7 | `api/src/recurrence.js` computes the next due date: elastic = last done + `everyDays`; fixed = next RRULE occurrence after a date, by calendar day in the household's time zone | Given a weekly Monday rule in `Europe/Bucharest`, when the next occurrence after a date across the October summer-time change is asked, then it is the right Monday at local midnight |
| R8 | 60 days of completions per household, statuses done, partial, skipped and postponed, with `chore`, `room` and `by` copies, `doneAt` and `minutes` | Given the seed, when the completions are counted, then all four statuses appear and every `doneAt` falls in the last 60 days |
| R9 | `lastDoneAt` is the latest done or partial completion; `nextDueAt` comes from R7, so the seeded chores show overdue, today and upcoming badges | Given the seed, when `GET .../chores` is called, then each chore's `lastDoneAt` matches its latest done/partial completion and all three `due` values appear |
| R10 | Generation is a pure function with a fixed Faker seed; dates are relative to the run's "now" | Given the same "now", when the generator runs twice, then it returns identical data |
| R11 | A second run deletes only the two demo households (with their subcollections) and writes them again | Given another household in the emulator, when the seed runs twice, then the demo counts are unchanged and the other household is untouched |
| R12 | All writes go through a storage function (DATA-1), in batches of at most 500 operations | Given more than 500 documents, when the seed writes, then all are stored |
| R13 | `npm --prefix api run emulators` imports and exports `emulator-data/` (`--import`, `--export-on-exit`); the folder is git-ignored; the test emulators stay in memory | Given a seeded emulator stopped with Ctrl+C, when it starts again, then the demo households and the catalog are still there |

## Out of scope

- Auth emulator users and `users/{uid}` profiles (`auth-api`); the members are fake uids.
- Showing fixed recurrence in the web app (TD-rooms-chores-views-3, `chores-crud-ui`).
- Completion semantics for the API (how skip and postpone move `nextDueAt`: `completions-api`); here they are history entries only.
- Seeding a real Firebase project; one-off chores.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `@faker-js/faker` 10.x (dev dependency, `fakerRO`, `seed()`) | Romanian names, repeatable output | a dev dependency; seeds change between majors (pin it) | chosen |
| Hand-written fixed data | no dependency | little variety; the roadmap names Faker | rejected |
| 2 households with fixed IDs, rewritten on each run | stable `VITE_DEMO_HOUSEHOLD_ID`, idempotent | a fixed volume | chosen (user) |
| N random households, or one per template | more volume | changing IDs, or more data than needed | rejected |
| Fixed recurrence as an iCal RRULE string | flexible; matches the later `ical-feed` | needs a parser | chosen (user) |
| `{ weekdays }` / `{ monthDay }` maps | no parser | a custom format to extend later | rejected (user) |
| `rrule` 2.8.x as the runtime dependency, wrapped in `recurrence.js` | RFC 5545, time zones through the built-in `Intl`; reused by the write and plan tasks | project activity uncertain | chosen (user) |
| `rrule-temporal`; a hand-written RRULE subset | full RFC 5545 on Temporal; no dependency | bundles the Temporal polyfill; parsing grows with every rule type | rejected |
| Names from the web's Romanian locale file | what a user who picks a template gets | the seed script reads a file of `web/` | chosen (user) |
| Emulator persistence with `--import`/`--export-on-exit` in `emulators` | data survives a clean stop | export only on Ctrl+C | chosen (user) |

Sources:

- https://fakerjs.dev/locales/ro
- https://unpkg.com/@faker-js/faker@10.5.0/README.md
- https://github.com/jkbrzt/rrule
- https://app.unpkg.com/rrule-temporal@1.4.1/files/README.md
- https://firebase.google.com/docs/emulator-suite/install_and_configure

## Constraints and assumptions

- Node 22+, `firebase-admin` 14, the Firestore emulator from `firebase.json`; the catalog is read from `catalog.json`, so `seed:catalog` is not required first.
- Every seeded chore has a calendar-day `nextDueAt` in the household's time zone (DATA-9); dates are Firestore Timestamps.
- Appliances stored as `{ type, name }`, the shape `docs/ARCHITECTURE.md` names.

## Impact

- Code areas touched: `api/src/recurrence.js`, a seed generator and command (`api/src/seed/`), a write function in `api/src/db/households.js` or a new storage module, `api/package.json`, `.gitignore`.
- Blast radius: low; new code, the read routes unchanged; only the `emulators` script changes behaviour.
- Increment budget: fits (about 250 lines in 6–7 files; `rrule` is the one runtime dependency, Faker a dev dependency).

## Split and placeholders

Not needed.

## Follow-ups

- None new; `chores-write-api` and `daily-plan-api` reuse `recurrence.js`.

## Open questions

- None
