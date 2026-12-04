---
task: seed-data
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Demo seed data

## Summary

`npm --prefix api run seed` writes two demo households (`demo-apartment`, `demo-studio`) to the emulator. They come from a pure, seeded generator that reads the catalog templates, the Romanian catalog names and a given "now". A new `recurrence.js` computes `nextDueAt` for elastic rules and fixed RRULE rules by calendar day in the household's time zone. The household store gets `replaceHousehold`, which deletes recursively and then writes in batches of at most 500. The `emulators` script imports and exports `emulator-data/`.

## Context

- `api/src/catalog/catalog.json`: templates `studio` (4 rooms) and `apartment` (7 rooms; `windows` and `radiators` appear in 3 rooms). Chores and templates carry `id`; chores have `roomType` or `appliance`, `action`, `recurrence: { type: "elastic", everyDays }`, `minutes`, `effort`, `importance`, `notify`.
- `web/src/i18n/locales/catalog/ro.json`: `catalog.{roomTypes, appliances, chores}` name maps.
- `api/src/dates.js`: `dayKey`, `dueState` (DATA-9); reused.
- `api/src/db/households.js`: the read store (DATA-1); `toChore` spreads all fields (TD-read-api-F1).
- `api/src/routes/households.js`: `ID_PATTERN` (not exported yet); every generated ID must match it.
- `api/src/db/firestore.js`: `getDb` keeps the first project ID per process; `node:test` runs each test file in its own process, so one project per test file.
- `api/src/catalog/seed.js`: the pattern for a command (try / `process.exitCode` / `closeDb`).
- `api/.env.example` already sets `FIREBASE_PROJECT_ID=demo-household-cleaning` and `FIRESTORE_EMULATOR_HOST`.
- `rrule` 2.8.1: a CommonJS bundle with no `exports` map; Node ESM guarantees only the default import.
- `api/test/households.test.js` stores `members` as an array; it stays unchanged (TEST-7). The seed uses the map that ARCHITECTURE and R3 name.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/dates.js` | modify | add `addDays(day, n)` and `startOfDay(day, timeZone)` |
| 2 | `api/src/recurrence.js` | create | `nextDueAt(recurrence, after, timeZone)` (R7) |
| 3 | `api/src/seed/households.js` | create | pure `generateDemoHouseholds({ catalog, names, now })` (R1, R3–R6, R10) |
| 4 | `api/src/seed/history.js` | create | pure `buildHistory(...)`: completions, `lastDoneAt`, `nextDueAt` (R8, R9) |
| 5 | `api/src/db/households.js` | modify | `replaceHousehold(demo)`: recursive delete, then chunked batches (R11, R12) |
| 6 | `api/src/seed/demo.js` | create | `seedDemo({ env, now, log })` → exit code: guard, generate, write, print counts (R1, R2) |
| 7 | `api/src/seed/cli.js` | create | entry point of `npm run seed` |
| 8 | `api/src/routes/households.js` | modify | `export const ID_PATTERN`, so T4 checks the real pattern |
| 9 | `api/package.json` | modify | `seed` script, `emulators` flags, `rrule`, `@faker-js/faker` |
| 10 | `.gitignore` | modify | `emulator-data/` (R13) |

## Steps

### Step 1. Dependencies

`npm --prefix api install rrule@2.8.1`; `npm --prefix api install --save-dev --save-exact @faker-js/faker@10.6.0` (pinned: seeded output changes between versions, R10). Check from `api/`: `node --input-type=module -e "import r from 'rrule'; console.log(typeof r.RRule)"` prints `function`.

### Step 2. Calendar-day helpers in `dates.js` (DATA-9)

- `addDays("2026-10-20", 7)` → `"2026-10-27"`: UTC arithmetic on the day key (`Date.parse(day + "T00:00:00Z")` + n days, `toISOString().slice(0, 10)`), so no DST gap.
- `zoneOffset(instant, timeZone)` (private): the zone's offset in ms at an instant, from `Intl.DateTimeFormat(..., { hourCycle: "h23", year…second: "numeric" }).formatToParts`, rebuilt with `Date.UTC` minus the instant.
- `startOfDay(day, timeZone)` → the instant of local 00:00. The critical part is the second offset read:

```javascript
export function startOfDay(day, timeZone) {
  const utcMidnight = Date.parse(`${day}T00:00:00Z`);
  const guess = utcMidnight - zoneOffset(utcMidnight, timeZone);
  return new Date(utcMidnight - zoneOffset(guess, timeZone)); // re-read: the offset can differ at the guess
}
```

### Step 3. `recurrence.js` (R7)

- `import rrule from "rrule"; const { RRule } = rrule;` (default import, see Step 1).
- `nextDueAt(recurrence, after, timeZone)`: `day = dayKey(after, timeZone)`. Elastic → `startOfDay(addDays(day, everyDays), timeZone)`. Fixed → `nextOccurrenceDay(rule, day)`, then `startOfDay` of it, or `null` when the rule has no more occurrences. Any other type throws `Unknown recurrence type`.
- Do not use `tzid`: rrule's results with it depend on the machine's time zone. Run the rule on floating days, where a UTC-midnight date stands for a local day:

```javascript
function nextOccurrenceDay(rule, day) {
  const dtstart = new Date(`${day}T00:00:00Z`);
  const next = new RRule({ ...RRule.parseString(rule), dtstart }).after(dtstart); // strictly after
  return next?.toISOString().slice(0, 10) ?? null;
}
```

`dtstart` is the `after` day, so the result has no hidden "now". The seed's rules always name `BYDAY` or `BYMONTHDAY` and never `INTERVAL` (see Risks).

### Step 4. Generator: households, rooms, chores (`seed/households.js`)

- Constants: `DEMO = [{ id: "demo-apartment", name: "Apartament demo", template: "apartment", members: 3 }, { id: "demo-studio", name: "Garsonieră demo", template: "studio", members: 1 }]`; `SEED = 20261204`; `TIME_ZONE = "Europe/Bucharest"` (exported for `history.js`).
- `generateDemoHouseholds({ catalog, names, now })` calls `fakerRO.seed(SEED)` at the start of every call (R10). No `new Date()`, no Faker date helpers; every date comes from `now` (JS-8).
- Members: uids `<householdId>-<n>` (for example `demo-apartment-1`), names from `fakerRO.person.fullName()`, `role` `owner` for the first and `member` for the others. `household = { name, timezone, ownerId, members: { [uid]: { name, role } }, memberIds }` (R3).
- Rooms follow the template order: id = `roomType`, or `roomType-2` for a repeat. `{ name: names.roomTypes[type], type, appliances: [{ type, name: names.appliances[type] }], choreCount }`; `choreCount` = the room's generated chores (R4).
- Chores: the catalog chores of the room's type, then those of each appliance (the selection `buildTemplateDocument` makes). With `catalogId` = the catalog chore's `id`: chore id = `${roomId}--${catalogId}` (unique for repeated appliances); `title: names.chores[catalogId]`, `action`, `room: { id, name }`, `appliance: { type, name } | null`, `recurrence`, `minutes`, `effort`, `importance`, `notify`, `assignee` = `fakerRO.helpers.arrayElement([...memberIds, null])` (R5).
- Fixed recurrence (R6): of the elastic chores with `everyDays` 7, every second one (by index) becomes `{ type: "fixed", rule: "FREQ=WEEKLY;BYDAY=<MO..SU, faker>" }`; of those with 30, every second one becomes `FREQ=MONTHLY;BYMONTHDAY=<1..28, faker>`.
- Then `buildHistory` (Step 5). Result: `[{ id, household, rooms, chores, completions }]`, each record `{ id, ...fields }`, dates as plain `Date`s (stored as Timestamps, DATA-9).

### Step 5. History (`seed/history.js`)

`today = dayKey(now, TIME_ZONE)`. Completion days have offsets in `[-59, -1]` from today, so every `doneAt` is in the last 60 days and before `now` (R8). `doneAt` = `startOfDay(day)` + 8–21 hours (faker); that range stays on the same local day even on a DST day.

- **Elastic, backwards, so R9 holds by construction:** faker picks `k`, the next due offset, in `[-5, everyDays - 1]`. The latest completion is on `today + k - everyDays` (≤ −1), status `done` or `partial`. Earlier ones step back by `everyDays` (±1 day jitter when `everyDays` ≥ 3) while the offset is ≥ −59, statuses from `weightedArrayElement` (done 70, partial 10, skipped 10, postponed 10). `nextDueAt = startOfDay(addDays(today, k))`. When even the latest day is before −59 (90 and 180 days), there are no completions and `lastDoneAt` is `null`, but `nextDueAt` is set.
- **Forced due states:** in each household, the first three elastic chores with `everyDays` ≥ 7 get `k` = −2, 0 and 3, so overdue, today and upcoming always appear (R9).
- **Fixed:** starting with `cursor = addDays(today, -60)`, repeat `occ = nextDueAt(recurrence, startOfDay(cursor, TIME_ZONE), TIME_ZONE)`; stop when `occ` is `null` or `dayKey(occ) ≥ today`; otherwise add a completion on that day and set `cursor = dayKey(occ)`. The latest is `done`, the others weighted as above. `nextDueAt = nextDueAt(recurrence, lastDoneAt, TIME_ZONE)`.
- **Every chore:** `lastDoneAt` = the latest `done`/`partial` `doneAt`, or `null`. Completion = `{ chore: { id, title }, room: { id, name }, by: { uid, name }, status, doneAt, minutes }`; `by` = the assignee, or a faker-picked member for the shared pool; `minutes` = the chore's minutes for `done`, half for `partial`, 0 otherwise. Completion id = `${choreId}--${day}`.

### Step 6. Storage: `replaceHousehold` in `db/households.js` (DATA-1)

`replaceHousehold({ id, household, rooms, chores, completions })` → `{ rooms, chores, completions }` (counts). `MAX_BATCH = 500` (Firestore's limit per batch), exported for T6. It builds one list of `[docRef, data]`: the household document first, then every record of the three subcollections (`id` split off as the document ID). The critical lines:

```javascript
await db.recursiveDelete(ref); // the document and all its subcollections (R11)
for (let start = 0; start < writes.length; start += MAX_BATCH) {
  const batch = db.batch();
  writes.slice(start, start + MAX_BATCH).forEach(([docRef, data]) => batch.set(docRef, data));
  await batch.commit(); // not atomic across batches: a failed run is repaired by the next run
}
```

### Step 7. Command (`seed/demo.js`, `seed/cli.js`)

`seedDemo({ env, now = new Date(), log = console })`:

1. Blank `env.FIRESTORE_EMULATOR_HOST` → `log.error("FIRESTORE_EMULATOR_HOST is not set: demo data goes only to the emulator (DATA-7)")`, return 1, before any `getDb` (R2).
2. `loadConfig(env)` gives the project ID. Missing, or not starting with `demo-` (the emulator-only projects, DATA-7) → `log.error(...)`, return 1.
3. Import `catalog.json` and `../../../web/src/i18n/locales/catalog/ro.json` with `with { type: "json" }`; `generateDemoHouseholds({ catalog, names: ro.catalog, now })`; `replaceHousehold` for each household in turn.
4. Log `demo-apartment: 7 rooms, N chores, M completions` per household; return 0 (R1).

`cli.js` follows `catalog/seed.js`: `process.exitCode = await seedDemo({ env: process.env })`; a thrown error prints `error.message` and sets exit code 1; `finally` calls `closeDb()`.

### Step 8. Scripts, ignore, export

- `api/package.json`: add `"seed": "node --env-file=.env src/seed/cli.js"`; set `"emulators"` to `firebase emulators:start --only firestore,auth --project demo-household-cleaning --import=../emulator-data --export-on-exit`. `../emulator-data` keeps the export at the repository root, outside the API's `prettier --check .`. `test` is unchanged: the test emulators stay in memory.
- `.gitignore`: `emulator-data/` under `# Firebase`.
- `routes/households.js`: `const ID_PATTERN` → `export const ID_PATTERN` (as `CATALOG_KEY_PATTERN` in `routes/catalog.js`).

## Interfaces and data

- CLI: `npm --prefix api run seed` reads `api/.env`, prints one count line per household; exit 0, or exit 1 with no writes without an emulator host or a `demo-` project. `npm --prefix api run emulators` now persists data across a Ctrl+C.
- Library: `nextDueAt(recurrence, after: Date, timeZone) → Date | null`; `addDays(day, n) → day`; `startOfDay(day, timeZone) → Date`; `generateDemoHouseholds({ catalog, names, now }) → Demo[]`; `store.replaceHousehold(demo) → { rooms, chores, completions }`; `seedDemo({ env, now, log }) → 0 | 1`.
- Data: the first real `households/{id}` documents with `rooms`, `chores`, `completions` (ARCHITECTURE fields); `recurrence` is `{ type: "elastic", everyDays }` or `{ type: "fixed", rule: "<RRULE without DTSTART>" }`; appliances are `{ type, name }` in rooms and `chore.appliance`.
- Dependencies: `rrule` 2.8.1 (runtime, `recurrence.js` only); `@faker-js/faker` 10.6.0 exact (dev; only the seed imports it, never `server.js`).

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/recurrence.test.js` | `FREQ=WEEKLY;BYDAY=MO`, `Europe/Bucharest`: after `2026-10-14T10:00Z` → `2026-10-18T21:00:00.000Z` (EEST); after `2026-10-21T10:00Z` → `2026-10-25T22:00:00.000Z` (EET, after the 25 Oct change) | R7 | new |
| T2 | `api/test/recurrence.test.js` | elastic 7 days from `2026-10-20T10:00Z` → `2026-10-26T22:00:00.000Z` (local midnight on 27 Oct, across the change) | R7 | new |
| T3 | `api/test/seed-generate.test.js` | two calls with the same `NOW` → `deepEqual` | R10 | new |
| T4 | `api/test/seed-generate.test.js` | generated data: both recurrence types, `nextDueAt` succeeds for every fixed rule; titles equal `names.chores[catalogId]` and `room` matches its room; `choreCount` equals the room's chores; all four statuses; every `doneAt` in `[NOW − 60 days, NOW)`; `lastDoneAt` = latest done/partial `doneAt` or `null`; every ID matches the imported `ID_PATTERN` | R4–R6, R8, R9 | new |
| T5 | `api/test/seed-guard.test.js` (own file, own project `demo-seed-guard`) | `seedDemo` with an env without `FIRESTORE_EMULATOR_HOST` → returns 1, logs the error; `households` in `demo-seed-guard` stays empty | R2 | new |
| T6 | `api/test/seed-store.test.js` (project `demo-seed-store`) | `replaceHousehold` with a synthetic household of 1 room, 1 chore and `MAX_BATCH + 1` completions (503 writes, so two batches): returns the counts, and the stored `completions` count is `MAX_BATCH + 1` | R12 | new |
| T7 | `api/test/seed-demo.test.js` (project `demo-seed-data`) | writes another household `other`, runs `seedDemo` twice: the room, chore and completion counts of both demos equal the generator's counts, and `other` is unchanged | R1, R11 | new |
| T8 | `api/test/seed-demo.test.js` | after the seed (same `NOW`), `createApp({ firebaseProjectId, now: () => NOW })`: `GET /households/demo-apartment` returns name, `Europe/Bucharest`, owner and 3 members; `GET .../chores` has `due` values `overdue`, `today` and `upcoming` | R3, R9 | new |

All existing API tests run again unchanged (TEST-7).

Commands:
- `npm --prefix api test && npm --prefix web run test:unit -- --run`
- `npm --prefix api run lint && npm --prefix web run lint`
- R13, manual (Java required): run `npm --prefix api run emulators`, then `npm --prefix api run seed` in a second terminal; stop with Ctrl+C; `emulator-data/` exists at the root and `git status` does not list it; start again: the Emulator UI (http://127.0.0.1:4000) shows `demo-apartment`, `demo-studio` and the `catalog*` collections.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| Member uids `demo-apartment-1`… with no Auth users or `users/{uid}` | auth is out of scope | `auth-api` |

## Size

- Production code: about 295 changed lines in 10 files: `dates.js` +20, `recurrence.js` 30, `seed/households.js` 85, `seed/history.js` 75, `db/households.js` +30, `seed/demo.js` 38, `seed/cli.js` 12, `routes/households.js` +1 (changed), `package.json` +4 (plus the lock file), `.gitignore` +1.
- New runtime dependency: `rrule` 2.8.1; development: `@faker-js/faker` 10.6.0.
- Budget: fits, at the file limit and close to the line limit. If the generator grows past it, move the forced due states into `history.js` first.

## Risks

- **`rrule` import form:** mitigated by the default import, checked in Step 1.
- **Fixed-rule semantics:** `dtstart` is the `after` day, so `INTERVAL>1` or a rule without `BYDAY`/`BYMONTHDAY` counts from that day. The seed uses neither; `chores-write-api` decides whether to store an anchor.
- **`--import` with a missing `emulator-data/`:** check on the first manual run; if it fails, create the folder in the script and record it in `dev-log.md`.
- **Ctrl+C on Windows through npm** ("Terminate batch job?") can end the CLI before the export finishes: answer `N`, or run `firebase emulators:export`; if it still fails, record a known issue.
- **Partial writes:** batches are not atomic together; the next run deletes and rewrites (R11).
- **Faker output changes:** exact version pin; T3 compares two runs, not a stored snapshot.

## Changes since the previous version

| Change | Reason |
| --- | --- |
| T6 is now a direct `replaceHousehold` test with `MAX_BATCH + 1` completions in one household (two batches); the "total > 500" assertion is gone; the old T6/T7 became T7/T8 | C1 |
| Steps 2, 3 and 6 keep only the decisive lines (offset re-read, floating `dtstart` with `.after()`, `recursiveDelete` then chunks); the rest is described; plan cut to about 200 lines | C2 |
| T5 moved to its own file and project (`getDb` keeps one project per process) | suggestion |
| `catalogId` names the catalog chore's `id` | suggestion |
| `ID_PATTERN` exported from `routes/households.js` for T4 (10th file) | suggestion |
| Step 5 fixed rules call `nextDueAt` with a `Date` (`startOfDay(cursor, TIME_ZONE)`) | suggestion |
| The guard also refuses a project ID without the `demo-` prefix | suggestion |
