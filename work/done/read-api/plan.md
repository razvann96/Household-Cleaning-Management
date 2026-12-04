---
task: read-api
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Read API for households, rooms and chores

## Summary

Add five read-only `GET` routes under `/api/households/:householdId` (household, rooms list, one room, chores list with `roomId` and `due` filters). A storage module reads Firestore and returns plain objects with ISO dates (DATA-1, DATA-2); a router validates ids, loads the household and filters chores; a small helper computes calendar days in the household's time zone with `Intl.DateTimeFormat` (DATA-9). No authentication yet: a placeholder `TODO(TD-read-api-1)`.

## Context

- `api/src/app.js`: `createApp` mounts routers and already takes test seams; add `householdStore` and `now`, built from `firebaseProjectId` like `catalogStore`.
- `api/src/db/catalog.js`: the pattern to copy (`createXStore(projectId)`, `getDb` called inside methods, `toRecord`).
- `api/src/routes/catalog.js`: the pattern for an id allow-list before the read (SEC-9) and the 404 body.
- `api/src/middleware/errors.js`: `notFound` and `errorHandler`; a 400 is sent directly with `{ error, fields }` (API-4).
- `docs/ARCHITECTURE.md`: data model (`households/{id}`, `rooms`, `chores`). Chores store `room: { id, name }`, `nextDueAt`, `lastDoneAt` as Timestamps or `null`.
- Express 5 routers support `router.param`, and an async handler that rejects reaches `errorHandler`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/dates.js` | create | `dayKey(date, timeZone)` and `dueState(nextDueAt, now, timeZone)`: pure day-boundary logic |
| 2 | `api/src/db/households.js` | create | `createHouseholdStore(projectId)`: `getHousehold`, `listRooms`, `getRoom`, `listChores` |
| 3 | `api/src/routes/households.js` | create | `createHouseholdsRouter({ householdStore, now })`: the five routes, id allow-list, `due` and `roomId` filters |
| 4 | `api/src/app.js` | modify | mount the router at `/api/households`; new options `householdStore`, `now` |
| 5 | `api/test/dates.test.js` | create | unit test of the day boundaries |
| 6 | `api/test/households.test.js` | create | HTTP tests on the emulator, plus one with a fake store |

## Steps

### Step 1. Day-boundary helper (`api/src/dates.js`)

`dayKey(date, timeZone)` returns `YYYY-MM-DD` for the calendar day of `date` in `timeZone`. The `en-CA` locale formats dates as year-month-day; the string compares correctly with `<`, `===` and `>`.

```javascript
export function dayKey(date, timeZone) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

// "overdue" | "today" | "upcoming"; null for a chore that was never scheduled.
export function dueState(nextDueAt, now, timeZone) {
  if (nextDueAt === null) return null;
  const due = dayKey(nextDueAt, timeZone);
  const today = dayKey(now, timeZone);
  if (due < today) return "overdue";
  return due === today ? "today" : "upcoming";
}
```

A household with an invalid `timezone` makes `Intl` throw a `RangeError`; it reaches `errorHandler` as a 500 (the stored value is written by our own code, so this is a data error, not user input).

### Step 2. Storage module (`api/src/db/households.js`)

Same shape as `createCatalogStore`; `getDb(projectId)` is called inside each method (D20). Paths: `households/{id}`, `.../rooms`, `.../chores`.

- `getHousehold(id)`: `null` when the document is missing; otherwise `{ id, name, timezone, ownerId, members }` (explicit pick: `memberIds` never leaves the module, API-9).
- `listRooms(householdId)`: `orderBy("name")`; each room `{ id, name, type, appliances, choreCount }`, with `appliances ?? []` and `choreCount ?? 0`.
- `getRoom(householdId, roomId)`: the same shape or `null`.
- `listChores(householdId)`: reads the whole collection, converts `nextDueAt` and `lastDoneAt` to ISO strings (or `null`), then sorts in memory, never-due last. Firestore's `orderBy` would drop documents without the field.

```javascript
const toIso = (timestamp) => timestamp?.toDate().toISOString() ?? null;

function byNextDueAt(a, b) {
  if (a.nextDueAt === b.nextDueAt) return 0;
  if (a.nextDueAt === null) return 1; // never-due chores go last
  if (b.nextDueAt === null) return -1;
  return a.nextDueAt < b.nextDueAt ? -1 : 1; // ISO strings of the same format compare as dates
}
```

### Step 3. Router (`api/src/routes/households.js`)

`createHouseholdsRouter({ householdStore, now })`, mounted at `/api/households`.

1. `router.param("householdId", ...)`: reject an id that does not match `/^[A-Za-z0-9_-]{1,128}$/` with 404 `{ error: "Household not found" }` **before** any read (Express decodes `%2F`, and `doc("a/b")` would read another path, SEC-9); otherwise `res.locals.household = await householdStore.getHousehold(id)`, and 404 when `null`; then `next()`. Every route therefore answers an unknown household with 404 first.
2. `GET /:householdId` → `res.json(res.locals.household)` (R1).
3. `GET /:householdId/rooms` → `householdStore.listRooms(id)` (R2).
4. `GET /:householdId/rooms/:roomId` → the same id allow-list on `roomId`, then `getRoom`; 404 `{ error: "Room not found" }` for a bad or unknown id (R3, R7).
5. `GET /:householdId/chores` (R4–R6, R7):
   - `due` is read only when it is a single string: `typeof req.query.due === "string"`; a value outside `overdue|today|upcoming` (an empty string, an array from `?due=a&due=b`) answers 400 `{ error: "Invalid query", fields: { due: "Must be one of overdue, today, upcoming" } }`, checked before the read. A missing `due` means no filter.
   - `roomId` is only compared with `chore.room?.id` in memory (no read by that value, so no allow-list is needed); it is ignored unless it is a string.
   - Filters run on the list from the store; `due` uses `dueState(new Date(chore.nextDueAt), now(), household.timezone)`, so chores with `nextDueAt: null` match no `due` value.

`now` defaults to `() => new Date()` in `createApp`; tests pass a fixed clock. The router gets a one-line comment `TODO(TD-read-api-1): add authenticate and requireMember (auth-api)`.

### Step 4. Mount in `createApp`

Add options `householdStore = createHouseholdStore(firebaseProjectId)` and `now = () => new Date()`, and mount `app.use("/api/households", createHouseholdsRouter({ householdStore, now }))` after the catalog router and before `notFound`. Update the comment above `createApp` (seams: `checkDatabase`, `readyTimeoutMs`, `householdStore`, `now`).

## Interfaces and data

All routes: `GET`, no body, `Content-Type: application/json`; errors use `{ error }` (API-4).

| Route | 200 body | Errors |
| --- | --- | --- |
| `/api/households/:householdId` | `{ id, name, timezone, ownerId, members }` | 404 unknown or malformed id |
| `.../rooms` | `[{ id, name, type, appliances, choreCount }]` in name order | 404 household |
| `.../rooms/:roomId` | `{ id, name, type, appliances, choreCount }` | 404 household, room or malformed id |
| `.../chores?roomId=&due=` | `[{ id, title, action, room, appliance, recurrence, minutes, effort, importance, notify, assignee, lastDoneAt, nextDueAt }]` by `nextDueAt`; dates ISO or `null` | 404 household; 400 `fields.due` |

Chore items carry the stored fields as they are (only the two dates are converted). No data model change, no configuration, no new dependency.

## Tests

Emulator tests use their own project ID `demo-read-api` and write fixtures through `getDb` (TEST-4, DATA-7), following `catalog-empty.test.js` (start the app with `firebaseProjectId`, `closeDb` in `after`). The fixed clock is `2026-12-10T22:30:00Z`: in `Pacific/Auckland` (UTC+13) it is already 11 December, so the local day differs from the UTC day.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/dates.test.js` | `dayKey` and `dueState` near local midnight in a non-UTC zone: an instant that is the 10th in UTC is "today" or "overdue" by the local day | R6 | new |
| T2 | `api/test/households.test.js` | household returns 200 with `id, name, timezone, ownerId, members` and no `memberIds` | R1 | new |
| T3 | same | rooms list: two rooms in name order, with `appliances` and `choreCount`; one room by id | R2, R3 | new |
| T4 | same | chores sorted by `nextDueAt` with a never-due chore last, dates as ISO strings | R4 | new |
| T5 | same | `?roomId=` keeps only that room's chores | R5 | new |
| T6 | same | `?due=overdue`, `today`, `upcoming` each return exactly the matching chore in `Pacific/Auckland`, with the fixed clock | R6 | new |
| T7 | same | unknown household (each route), unknown room, `%2F` in an id: 404 `{ error }`; `?due=soon` and `?due=a&due=b`: 400 with `fields.due` | R7 | new |
| T8 | same | `createApp({ householdStore: fake })` answers the household route from the fake, with no Firestore project | R8 | new |

Existing tests (`app`, `catalog*`, `health-ready`, `errors`, `firestore*`, `config`) run again unchanged.

Commands: `npm --prefix api test`, `npm --prefix api run lint`. The web commands are not affected (no web change); `npm --prefix web run test:unit -- --run` is not rerun.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| `TD-read-api-1`: the routes are open (no `authenticate`, no `requireMember`) | no authentication until `auth-api`; any caller can read any household | `auth-api` |
| `choreCount` is read as stored (0 when absent) | no writer maintains it yet | `rooms-write-api`, `chores-write-api` |

`work/read-api/tech-debt.md` records TD-read-api-1 (written by task-development).

## Size

- Production code: about 170 changed lines in 4 files (`dates.js` ~25, `db/households.js` ~65, `routes/households.js` ~70, `app.js` ~10); new runtime dependencies: none.
- Increment budget: fits (under 300 lines, under 10 files).

## Risks

- `Intl.DateTimeFormat` with `en-CA` gives `YYYY-MM-DD` in current Node (22+); T1 would fail if the format changed: it asserts exact strings.
- Reading all chores per request scales with household size: acceptable for tens of chores; pagination is a later task (out of scope).
- Emulator single-project warning in `firestore-debug.log` with several project IDs: known, not a failure (see `catalog-empty.test.js`).
- Order of `router.param` and the routes: a bad `householdId` must never reach `getHousehold`; T7 covers `%2F`.

## Changes since the previous version

First version.
