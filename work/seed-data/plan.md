---
task: seed-data
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Demo seed data

## Summary

`npm --prefix api run seed` writes two demo households (`demo-apartment`, `demo-studio`) to the emulator. They come from a pure, seeded generator that reads the catalog templates, the Romanian catalog names and a given "now". A new `recurrence.js` computes `nextDueAt` for elastic rules and fixed RRULE rules by calendar day in the household's time zone. The household store gets `replaceHousehold`, which deletes recursively and then writes in batches of at most 500. The `emulators` script imports and exports `emulator-data/`.

## Context

- `api/src/catalog/catalog.json`: templates `studio` (4 rooms) and `apartment` (7 rooms; `windows` and `radiators` appear in 3 rooms, so appliance chores repeat). Chores carry `roomType` or `appliance`, `action`, `recurrence: { type: "elastic", everyDays }`, `minutes`, `effort`, `importance`, `notify`.
- `web/src/i18n/locales/catalog/ro.json`: `catalog.{roomTypes, appliances, chores}` name maps (54 chore titles).
- `api/src/dates.js`: `dayKey`, `dueState` (DATA-9); reused here.
- `api/src/db/households.js`: the read store (DATA-1). `toChore` spreads all fields (TD-read-api-F1), so the seeded fields reach the web as they are.
- `api/src/routes/households.js`: `ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/`; every generated ID must match it.
- `api/src/catalog/seed.js`: the pattern for a command (try / `process.exitCode` / `closeDb`).
- `api/.env.example`: already sets `FIREBASE_PROJECT_ID=demo-household-cleaning` and `FIRESTORE_EMULATOR_HOST`, so `npm run seed` works out of the box.
- `rrule` 2.8.1: `main` is a CommonJS bundle with no `exports` map and no `"type": "module"`. Node ESM therefore guarantees only the default import.
- `api/test/households.test.js` stores `members` as an array. It stays unchanged (TEST-7); the seed uses the map that ARCHITECTURE and R3 name.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/dates.js` | modify | add `addDays(day, n)` and `startOfDay(day, timeZone)` |
| 2 | `api/src/recurrence.js` | create | `nextDueAt(recurrence, after, timeZone)` (R7) |
| 3 | `api/src/seed/households.js` | create | pure `generateDemoHouseholds({ catalog, names, now })`: households, rooms, chores (R1, R3–R6, R10) |
| 4 | `api/src/seed/history.js` | create | pure `buildHistory(...)`: completions, `lastDoneAt`, `nextDueAt` per chore (R8, R9) |
| 5 | `api/src/db/households.js` | modify | `replaceHousehold(demo)`: recursive delete, then chunked batches (R11, R12) |
| 6 | `api/src/seed/demo.js` | create | `seedDemo({ env, now, log })` → exit code: emulator guard, generate, write, print counts (R1, R2) |
| 7 | `api/src/seed/cli.js` | create | entry point of `npm run seed`: calls `seedDemo`, sets `process.exitCode`, `closeDb` |
| 8 | `api/package.json` | modify | `seed` script, the `emulators` flags, `rrule` and `@faker-js/faker` |
| 9 | `.gitignore` | modify | `emulator-data/` (R13) |

## Steps

### Step 1. Dependencies

`npm --prefix api install rrule@2.8.1` and `npm --prefix api install --save-dev --save-exact @faker-js/faker@10.6.0`. Faker is pinned because its seeded output changes between versions (R10). Then check the import form: `node --input-type=module -e "import r from 'rrule'; console.log(typeof r.RRule)"` from `api/` must print `function`.

### Step 2. Calendar-day helpers in `dates.js`

`addDays("2026-10-20", 7)` → `"2026-10-27"`: plain UTC arithmetic on the day key, so it has no DST gap. `startOfDay(day, timeZone)` → the instant of local midnight, using only `Intl`:

```javascript
// The instant of 00:00 on a calendar day (YYYY-MM-DD) in a time zone (DATA-9).
export function startOfDay(day, timeZone) {
  const utcMidnight = Date.parse(`${day}T00:00:00Z`);
  const guess = utcMidnight - zoneOffset(utcMidnight, timeZone);
  return new Date(utcMidnight - zoneOffset(guess, timeZone)); // re-read: the offset can differ at the guess
}

function zoneOffset(instant, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "numeric",
    day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(instant);
  const v = Object.fromEntries(parts.map((part) => [part.type, Number(part.value)]));
  return Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute, v.second) - instant;
}
```

### Step 3. `recurrence.js`

Do not use `tzid`, because rrule's results with it depend on the machine's time zone. Run the rule on floating days instead: a UTC-midnight date stands for a local day.

```javascript
import rrule from "rrule"; // CommonJS without an exports map: only the default import is guaranteed
import { addDays, dayKey, startOfDay } from "./dates.js";

const { RRule } = rrule;

// The next due instant (local midnight) after `after`; null when a fixed rule has no more occurrences.
export function nextDueAt(recurrence, after, timeZone) {
  const day = dayKey(after, timeZone);
  if (recurrence.type === "elastic") {
    return startOfDay(addDays(day, recurrence.everyDays), timeZone);
  }
  if (recurrence.type === "fixed") {
    const next = nextOccurrenceDay(recurrence.rule, day);
    return next === null ? null : startOfDay(next, timeZone);
  }
  throw new Error(`Unknown recurrence type: ${recurrence.type}`);
}

// Floating days: rrule runs in UTC on dates that stand for local days, so no time zone shifts a day.
function nextOccurrenceDay(rule, day) {
  const dtstart = new Date(`${day}T00:00:00Z`);
  const next = new RRule({ ...RRule.parseString(rule), dtstart }).after(dtstart); // strictly after
  return next?.toISOString().slice(0, 10) ?? null;
}
```

`dtstart` is the `after` day itself. The result is therefore deterministic, with no hidden "now". The seed's rules always name `BYDAY` or `BYMONTHDAY` and never `INTERVAL` (see Risks).

### Step 4. Generator: households, rooms, chores (`seed/households.js`)

- `const DEMO = [{ id: "demo-apartment", name: "Apartament demo", template: "apartment", members: 3 }, { id: "demo-studio", name: "Garsonieră demo", template: "studio", members: 1 }]`; `SEED = 20261204`; `TIME_ZONE = "Europe/Bucharest"`.
- `generateDemoHouseholds({ catalog, names, now })` calls `fakerRO.seed(SEED)` at the start of every call (R10). It uses no `new Date()` and no Faker date helpers; every date comes from `now`.
- Members: uids `demo-<n>` per household (for example `demo-apartment-1`), names from `fakerRO.person.fullName()`, `role` `owner` for the first member and `member` for the others. `household = { name, timezone, ownerId: <first uid>, members: { [uid]: { name, role } }, memberIds }` (R3).
- Rooms come from the template in order: id = `roomType`, or `roomType-2` for a repeat (only `house` has one). `{ name: names.roomTypes[type], type, appliances: [{ type, name: names.appliances[type] }], choreCount }`, where `choreCount` is the number of chores generated for the room (R4).
- Chores are the catalog chores of the room's type, then those of each appliance, the same selection `buildTemplateDocument` makes. Chore id = `${roomId}--${catalogKey}`, unique even for repeated appliances. Fields: `title: names.chores[key]`, `action`, `room: { id, name }`, `appliance: { type, name } | null`, `recurrence`, `minutes`, `effort`, `importance`, `notify`, `assignee` (`fakerRO.helpers.arrayElement([...memberIds, null])`) (R5).
- Fixed recurrence (R6): of the elastic chores with `everyDays` 7, every second one (by index) becomes `{ type: "fixed", rule: "FREQ=WEEKLY;BYDAY=<MO..SU picked by faker>" }`. Of those with 30, every second one becomes `FREQ=MONTHLY;BYMONTHDAY=<1..28>`.
- Then `buildHistory` (Step 5) adds the completions and the two dates. The result is `[{ id, household, rooms: [{ id, ...fields }], chores: [{ id, ...fields }], completions: [{ id, ...fields }] }]` with plain `Date`s; the Admin SDK stores them as Timestamps (DATA-9).

### Step 5. History (`seed/history.js`)

`today = dayKey(now, TIME_ZONE)`. A completion falls on a day offset from today in `[-59, -1]`, so every `doneAt` lies in the last 60 days and before `now` (R8). `doneAt` = `startOfDay(day)` + 8–21 hours from faker; that hour range keeps the instant on the same local day even on a DST day.

- **Elastic, working backwards so that R9 holds by construction:** pick `k`, the next due offset, from faker in `[-5, everyDays - 1]`. The latest completion falls on `today + k - everyDays` (≤ −1) with status `done` or `partial`. Earlier entries go back by `everyDays` (±1 day of faker jitter when `everyDays` ≥ 3) while the offset is ≥ −59. Their statuses come from `weightedArrayElement`: done 70, partial 10, skipped 10, postponed 10. `nextDueAt = startOfDay(today + k)`. When even the latest day falls before −59 (90-day and 180-day chores), the chore has no completions and `lastDoneAt` is `null`, but it still has a `nextDueAt`.
- **Forced due states:** in each household, the first three elastic chores with `everyDays` ≥ 7 get `k` = −2, 0 and 3, so overdue, today and upcoming always appear (R9).
- **Fixed:** completions fall on each occurrence in the window, found by calling `nextDueAt(rule, cursor)` from day −60 while the day is before today. The latest occurrence is `done`; the others are weighted as above. `nextDueAt = nextDueAt(recurrence, lastDoneAt, TIME_ZONE)`.
- **For every chore:** `lastDoneAt` = the `doneAt` of the latest `done`/`partial` completion, or `null`. A completion is `{ chore: { id, title }, room: { id, name }, by: { uid, name }, status, doneAt, minutes }`. `by` is the assignee, or a faker-picked member for the shared pool. `minutes` is the chore's minutes for `done`, half of them for `partial` and 0 otherwise. Completion id = `${choreId}--${dayKey}`.

### Step 6. Storage: `replaceHousehold` in `db/households.js` (DATA-1)

```javascript
const MAX_BATCH = 500; // Firestore's limit of operations per batch
// Not atomic across batches: a failed run leaves a partial demo household, and the next run replaces it.
async replaceHousehold({ id, household: fields, rooms, chores, completions }) {
  const db = getDb(projectId);
  const ref = db.collection("households").doc(id);
  await db.recursiveDelete(ref); // the document and all its subcollections (R11)
  const writes = [
    [ref, fields],
    ...[["rooms", rooms], ["chores", chores], ["completions", completions]].flatMap(
      ([name, records]) => records.map(({ id: docId, ...data }) => [ref.collection(name).doc(docId), data]),
    ),
  ];
  for (let start = 0; start < writes.length; start += MAX_BATCH) {
    const batch = db.batch();
    writes.slice(start, start + MAX_BATCH).forEach(([docRef, data]) => batch.set(docRef, data));
    await batch.commit();
  }
  return { rooms: rooms.length, chores: chores.length, completions: completions.length };
}
```

### Step 7. Command (`seed/demo.js`, `seed/cli.js`)

`seedDemo({ env, now = new Date(), log = console })`:

1. If `env.FIRESTORE_EMULATOR_HOST` is blank, it calls `log.error("FIRESTORE_EMULATOR_HOST is not set: demo data goes only to the emulator (DATA-7)")` and returns 1. This happens before any `getDb` call (R2).
2. It reads the project ID with `loadConfig(env)`. A missing ID logs an error and returns 1.
3. It imports `catalog.json` and `../../../web/src/i18n/locales/catalog/ro.json` with `with { type: "json" }`, calls `generateDemoHouseholds({ catalog, names: ro.catalog, now })`, then calls `replaceHousehold` for each household in turn.
4. For each household it logs `demo-apartment: 7 rooms, N chores, M completions`, then returns 0 (R1).

`cli.js` follows `catalog/seed.js`: `process.exitCode = await seedDemo({ env: process.env })`; a thrown error prints `error.message` and sets exit code 1; `finally` calls `closeDb()`.

### Step 8. Scripts and ignore

- `api/package.json` scripts:
  - add `"seed": "node --env-file=.env src/seed/cli.js"`;
  - set `"emulators"` to `firebase emulators:start --only firestore,auth --project demo-household-cleaning --import=../emulator-data --export-on-exit`.
- The `../emulator-data` path keeps the exported JSON at the repository root, outside the API's `prettier --check .`. `test` is unchanged, so the test emulators stay in memory.
- `.gitignore`: add `emulator-data/` under `# Firebase`.

## Interfaces and data

- CLI: `npm --prefix api run seed`. It reads `api/.env` and prints one count line per household; exit 0 on success, exit 1 with no writes without an emulator host. `npm --prefix api run emulators` now persists data across a Ctrl+C.
- Library: `nextDueAt(recurrence, after: Date, timeZone) → Date | null`; `addDays(day, n) → day`; `startOfDay(day, timeZone) → Date`; `generateDemoHouseholds({ catalog, names, now }) → Demo[]`; `store.replaceHousehold(demo) → { rooms, chores, completions }`; `seedDemo({ env, now, log }) → 0 | 1`.
- Data:
  - first real documents in `households/{id}` plus `rooms`, `chores` and `completions` with the ARCHITECTURE fields;
  - `recurrence` is now `{ type: "elastic", everyDays }` or `{ type: "fixed", rule: "<RRULE without DTSTART>" }`;
  - appliances are stored as `{ type, name }`, in rooms and in `chore.appliance`.
- Dependencies:
  - `rrule` 2.8.1 (runtime, used by `recurrence.js`);
  - `@faker-js/faker` 10.6.0 exact (dev). Only the seed command imports it, never `server.js`.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/recurrence.test.js` | `FREQ=WEEKLY;BYDAY=MO` in `Europe/Bucharest`: after `2026-10-14T10:00Z` → `2026-10-18T21:00:00.000Z` (EEST); after `2026-10-21T10:00Z` → `2026-10-25T22:00:00.000Z` (EET, after the 25 Oct change) | R7 | new |
| T2 | `api/test/recurrence.test.js` | elastic 7 days from `2026-10-20T10:00Z` → `2026-10-26T22:00:00.000Z` (local midnight on 27 Oct, across the change) | R7 | new |
| T3 | `api/test/seed-generate.test.js` | two calls with the same `NOW` → `deepEqual` | R10 | new |
| T4 | `api/test/seed-generate.test.js` | for the generated data: both recurrence types, and `nextDueAt` succeeds for every fixed rule; titles equal `names.chores[key]` and `room` matches its room; `choreCount` equals the room's chores; all four statuses appear; every `doneAt` is in `[NOW − 60 days, NOW)`; `lastDoneAt` equals the latest done/partial `doneAt` (or `null`); every ID matches `ID_PATTERN` | R4–R6, R8, R9 | new |
| T5 | `api/test/seed-demo.test.js` | `seedDemo` with an env without `FIRESTORE_EMULATOR_HOST` → returns 1, logs the error, and `households` in the test project stays empty | R2 | new |
| T6 | `api/test/seed-demo.test.js` | the test writes another household (`other`, project `demo-seed-data`) and runs `seedDemo` twice. Then the room, chore and completion counts of both demos equal the generator's counts, `other` is unchanged, and the total document count is > 500 | R1, R11, R12 | new |
| T7 | `api/test/seed-demo.test.js` | after the seed (same `NOW`), `createApp({ firebaseProjectId, now: () => NOW })`: `GET /households/demo-apartment` returns name, `Europe/Bucharest`, owner and 3 members; `GET .../chores` has `due` values `overdue`, `today` and `upcoming` | R3, R9 | new |

All existing API tests run again unchanged (TEST-7).

Commands:
- `npm --prefix api test && npm --prefix web run test:unit -- --run`
- `npm --prefix api run lint && npm --prefix web run lint`
- R13, manual (Java required):
  1. Run `npm --prefix api run emulators`, then `npm --prefix api run seed` in a second terminal.
  2. Stop the emulators with Ctrl+C. `emulator-data/` should now exist at the root, and `git status` should not list it.
  3. Start the emulators again. The Emulator UI (http://127.0.0.1:4000) should show `demo-apartment`, `demo-studio` and the `catalog*` collections.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| Member uids `demo-apartment-1`… with no Auth users or `users/{uid}` | auth is out of scope | `auth-api` |

## Size

- Production code: about 290 changed lines in 9 files.
  - `dates.js` +20
  - `recurrence.js` 30
  - `seed/households.js` 85
  - `seed/history.js` 75
  - `db/households.js` +30
  - `seed/demo.js` 35
  - `seed/cli.js` 12
  - `package.json` +4 (plus the lock file)
  - `.gitignore` +1
- New runtime dependency: `rrule` 2.8.1; development: `@faker-js/faker` 10.6.0.
- Increment budget: fits, close to the limit. If the generator grows past it, move the forced due states into `history.js` first; the generator and history files do not split any further.

## Risks

- **The `rrule` import form:** the CommonJS bundle may expose no named exports. Mitigation: the default import, checked in Step 1.
- **Fixed-rule semantics:** `dtstart` is the `after` day, so `INTERVAL>1` and a rule without `BYDAY`/`BYMONTHDAY` count from that day. The seed uses neither; `chores-write-api` decides whether to store an anchor.
- **`--import` with a missing `emulator-data/`:** on the first run the CLI may warn or fail. Mitigation: check on the first manual run. If it fails, the developer creates the folder in the script (`--import` accepts only a folder) and records the change in `dev-log.md`.
- **Ctrl+C on Windows through npm** ("Terminate batch job?") can end the CLI before the export finishes. Mitigation: the manual R13 check; answer `N`, or run `firebase emulators:export` if needed. If it fails, record it as a known issue.
- **Partial writes:** batches are not atomic together. Mitigation: the next run deletes and rewrites (R11).
- **Faker output changes:** the exact version pin; T3 compares two runs, not a stored snapshot.

## Changes since the previous version

None (version 1).
