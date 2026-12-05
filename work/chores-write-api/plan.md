---
task: chores-write-api
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Chores write API (create and delete)

## Summary

`POST /api/households/:householdId/chores` creates a custom chore (elastic, fixed or the new one-off type) after a pure body parser that checks every field, the RRULE against a per-frequency allow-list and the first due day. One store transaction reads the household, the room with its chores and the household's chore count, then writes the chore and the room's recomputed `choreCount`. `DELETE .../chores/:choreId` removes a chore and recomputes `choreCount`. A cap of 400 chores per household (`MAX_CHORES`) is checked in chore, room and appliance POSTs.

## Context

- `api/src/db/households.js`: `createRoom` (household read for the time zone, then a `select().limit()` cap query), private `readRoom` (room plus its `room.id` chore query, `appliance` field) reused for R3 and R9; `addAppliance` filters out existing chore IDs (`added`).
- `api/src/routes/households.js`: `router.param` handlers (SEC-9), conflict maps, the GET chores handler computes `due` inline.
- `api/src/validation/households.js`: `collect`, `checkName` (60 max, so a title needs its own check).
- `api/src/catalog/build.js`: `firstDueAt` sends every non-fixed type through `everyDays` arithmetic, so `once` must not reach it (NaN date).
- `api/src/recurrence.js`: `nextDueAt` throws for unknown types; `nextOccurrenceDay` is private.
- Other `recurrence.type` readers: `seed/history.js`, `seed/households.js` (catalog and seed data only, never `once`); `web/.../ChoreRow.vue` shows no text for non-elastic (TD-rooms-chores-views-3). None changes.
- Measured with `rrule` 2.8.1: a rule with no occurrence scans to year 9999 even with `until`: `FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30` 6.1 s, `FREQ=WEEKLY;BYMONTH=2;BYMONTHDAY=30` 1.1 s, `FREQ=DAILY;INTERVAL=7;BYDAY=TU` 0.9 s (from a Saturday), `FREQ=MONTHLY;BYDAY=MO;BYSETPOS=6` 0.3 s, `FREQ=YEARLY;BYMONTH=2` from 31 January (day defaults to `dtstart`'s) 70 ms. `nextDueAt` re-anchors `dtstart` at every call, so a rule must be safe from any start day, not only today.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/chores.js` | create | `parseCreateChoreBody`: fields, defaults, recurrence, RRULE allow-list, `dueOn` |
| 2 | `api/src/recurrence.js` | modify | `once` → `null`; export `nextOccurrenceDay` |
| 3 | `api/src/catalog/build.js` | modify | `buildNewChore` (copies, defaults, first due day) |
| 4 | `api/src/db/households.js` | modify | `MAX_CHORES`, `createChore`, `deleteChore`, cap in `createRoom` and `addAppliance` |
| 5 | `api/src/routes/households.js` | modify | POST and DELETE chore routes, `choreId` param, `withDue` helper, cap messages |
| 6 | `api/test/chores-write.test.js` | create | HTTP tests on the emulators |
| 7 | `api/test/chores-validation.test.js` | create | pure parser tests (rules, `dueOn`) |
| 8 | `api/test/recurrence.test.js` | modify | `once` gives `null` |

## Steps

### Step 1. `recurrence.js`

In `nextDueAt`, before the throw: `if (recurrence.type === "once") return null;` (no next occurrence after it is done, R4). Export `nextOccurrenceDay(rule, day)` unchanged (day key in, day key or `null` out).

### Step 2. RRULE allow-list in `validation/chores.js`

`checkRule(rule, today)` → `{ value }` or `{ error }`. Shape first, then one bounded `rrule` call. A string of at most 200 characters, split on `;` into `KEY=VALUE` parts; a malformed part, a repeated key, a key outside the table or a missing `FREQ` is an error. Every accepted rule has at least one occurrence in each period (day, week, month, year) from any start day, so `rrule` never scans empty periods (Context):

| FREQ | Allowed parts | Extra conditions |
| --- | --- | --- |
| DAILY | `INTERVAL`, `BYDAY` | `BYDAY` only without an `INTERVAL` above 1 |
| WEEKLY | `INTERVAL`, `BYDAY` | |
| MONTHLY | `INTERVAL`, `BYDAY`, `BYMONTHDAY`, `BYSETPOS` | exactly one of `BYDAY`, `BYMONTHDAY` |
| YEARLY | the MONTHLY parts and `BYMONTH` | exactly one of `BYDAY`, `BYMONTHDAY` |

Values: `INTERVAL` 1–99; `BYDAY` a comma list of `MO`…`SU`, under MONTHLY and YEARLY each with an optional ordinal ±1–4; `BYMONTHDAY` a list of ±1–28; `BYMONTH` a list of 1–12; `BYSETPOS` one value ±1–4, only with a `BYDAY` without ordinals (each month has at least 4 of every weekday). Then the first occurrence from today must exist within 730 days (R5).

```javascript
const DAY = "(MO|TU|WE|TH|FR|SA|SU)";
const DAYS = new RegExp(`^${DAY}(,${DAY})*$`);
const NTH_DAYS = new RegExp(`^(-?[1-4])?${DAY}(,(-?[1-4])?${DAY})*$`);
const MONTH_DAY = "-?([1-9]|1[0-9]|2[0-8])";
const MONTH_DAYS = new RegExp(`^${MONTH_DAY}(,${MONTH_DAY})*$`);
const MONTHS = /^([1-9]|1[0-2])(,([1-9]|1[0-2]))*$/;
const RULE_ERROR = "Give a supported repeat rule";

// Shape first: rrule scans empty periods up to year 9999 (seconds of CPU per request), so it only
// sees rules with an occurrence in every period, from any start day (SEC-9).
function checkRule(rule, today) {
  const parts = typeof rule === "string" && rule.length <= 200 ? ruleParts(rule) : null;
  if (!parts || !isSupported(parts)) return { error: RULE_ERROR };
  const first = nextOccurrenceDay(rule, addDays(today, -1)); // from today on, as firstDueAt
  return first !== null && first <= addDays(today, MAX_AHEAD_DAYS)
    ? { value: rule }
    : { error: "The rule has no day in the next 2 years" };
}
```

`ruleParts` returns a `Map` or `null`; `isSupported` applies the table (one object `{ DAILY: [...], ... }` of allowed keys, then the value patterns and the extra conditions). `MAX_AHEAD_DAYS = 730`.

### Step 3. Body parser in `validation/chores.js`

`parseCreateChoreBody(body, { actions, applianceTypes, members, today })` → `{ value }` with every default applied, or `{ fields }` (uses `collect`). `members` is `res.locals.household.members`; `today` the household's day key.

| Field | Check | Default |
| --- | --- | --- |
| `title` | string, trimmed, 1–80 | required |
| `roomId` | string matching `ID_PATTERN` (body IDs pass no `router.param`, SEC-9) | required |
| `recurrence` | object; `type` `elastic` with integer `everyDays` 1–365 → `{ type, everyDays }`; `fixed` with `checkRule` → `{ type, rule }`; `once` → `{ type }` (other keys dropped) | required |
| `applianceType` | `null` or in `applianceTypes` | `null` |
| `action` | `null` or in `actions` | `null` |
| `minutes` | integer 1–240 (`Number.isInteger`) | 15 |
| `effort`, `importance` | integer 1–3 | 2 |
| `notify` | `never`, `digest`, `push` | `"digest"` |
| `assignee` | `null`, or a string with `Object.hasOwn(members, assignee)` (a plain lookup accepts `"constructor"`) | `null` |
| `dueOn` | in this order: a string matching `^\d{4}-\d{2}-\d{2}$`; `Date.parse` of `<dueOn>T00:00:00Z` not NaN (an impossible month or day such as `2026-13-01` gives NaN, and `addDays` would then throw a `RangeError`, a 500); `addDays(dueOn, 0) === dueOn` (`2026-02-30` parses as 2 March); `today` ≤ `dueOn` ≤ `addDays(today, 730)` (string compare). Each failure is 400 `fields.dueOn` | absent |

The assignee is checked here against the household `requireMember` already read (scope constraint), so a non-member gives 400 `fields.assignee` with the other fields at once.

### Step 4. `buildNewChore` in `catalog/build.js`

Pure: `buildNewChore({ input, room, appliance, timezone, now })` → the chore document without ID. `input` is the parsed value minus `roomId`, `applianceType`, `dueOn`; `room` is `{ id, name }`, `appliance` `{ type, name }` or `null`, both from the stored room (R3). Adds `lastDoneAt: null` and `nextDueAt`:

```javascript
// dueOn sets the day exactly; once and elastic are due today; fixed reuses firstDueAt (D55, R6),
// which counts from yesterday (firstDueAt never sees once).
function firstChoreDueAt(recurrence, dueOn, today, timeZone) {
  if (dueOn) return startOfDay(dueOn, timeZone);
  return recurrence.type === "fixed"
    ? firstDueAt(recurrence, 0, 1, today, timeZone)
    : startOfDay(today, timeZone);
}
```

A fixed rule without `dueOn` keeps the existing `firstDueAt` behavior that R6 names. It runs `nextDueAt` from yesterday, so a rule whose days follow the start day takes yesterday as its phase: from Saturday 5 Dec, a bare `FREQ=WEEKLY` gives Friday 11 Dec (not Saturday 5 Dec), and `FREQ=DAILY;INTERVAL=3` gives Monday 7 Dec. This is not changed here; `dueOn` sets the day exactly, and the web form (`chores-crud-ui`) can send it.

### Step 5. Store: `MAX_CHORES`, `createChore`, `deleteChore`

`export const MAX_CHORES = 400;` with the comment: bounds the time zone change transaction (10 MiB, 270 s), in-memory reads (D28) and the daily plan. A private `choreCap = (householdId) => household(householdId).collection("chores").select().limit(MAX_CHORES)`.

`createChore({ householdId, roomId, applianceType, build })`, one transaction, reads first (DATA-5): the household (its time zone, so a parallel time zone change conflicts), `readRoom`, the cap query. Results: `null` (no household), `{ missing: "roomId" }`, `{ missing: "applianceType" }` (not in the room's `appliances`), `{ conflict: "limit" }`, `{ chore }`.

```javascript
const found = await readRoom(tx, householdId, roomId);
if (!found) return { missing: "roomId" };
const appliance = applianceType === null ? null
  : (found.data.appliances ?? []).find((item) => item.type === applianceType);
if (appliance === undefined) return { missing: "applianceType" };
if ((await tx.get(choreCap(householdId))).size + 1 > MAX_CHORES) return { conflict: "limit" };
const chore = build({ room: { id: roomId, name: found.data.name },
  appliance: appliance && { type: appliance.type, name: appliance.name },
  timezone: householdSnapshot.get("timezone") });
const choreRef = household(householdId).collection("chores").doc(); // auto-ID matches ID_PATTERN
tx.set(choreRef, chore);
tx.update(found.roomRef, { choreCount: found.chores.length + 1 }); // R9, from the query
return { chore: { id: choreRef.id, ...chore, lastDoneAt: null, nextDueAt: chore.nextDueAt.toISOString() } };
```

Every read comes before the first write; an early `return` writes nothing.

`deleteChore(householdId, choreId)`, one transaction: read the chore (`null` if missing), then its room (`room.id` from the chore) and that room's chore query, then delete the chore and, only when the room document exists, set `choreCount` to the query size minus 1 (`tx.update` on a missing document throws, a 500). Completions are not touched (D61). Returns `null` or `{ deleted: true }`.

Cap in `createRoom` and `addAppliance`: read `choreCap` with the other reads; after `build`, `size + chores.length > MAX_CHORES` (`added.length` for appliances) returns `{ conflict: "choreLimit" }` before any write. An appliance or room without new chores still passes at the cap.

### Step 6. Routes

- `const CHORE_LIMIT = \`A household has at most ${MAX_CHORES} chores\``; add `choreLimit: CHORE_LIMIT` to `ROOM_CONFLICTS` and `APPLIANCE_CONFLICTS`; `ACTIONS` from `catalog.actions`; `REFERENCE_ERRORS = { roomId: "Room not found in this household", applianceType: "The room has no such appliance" }`.
- `router.param("choreId")`: 404 `Chore not found` unless `ID_PATTERN` (runs after `requireMember`).
- `withDue(chore, today, timezone)` extracted from the GET handler (with its `null` guard); GET and POST use it.
- `POST /:householdId/chores`: `today = dayKey(now(), household.timezone)`; parse (400 `Invalid chore` with `fields`); `createChore` with `build` calling `buildNewChore({ input, room, appliance, timezone, now: now() })`; `null` → 404; `missing` → 400 with `fields: { [missing]: REFERENCE_ERRORS[missing] }`; conflict → 409 `CHORE_LIMIT`; 201 with `Location` `/api/households/<id>/chores/<choreId>` and `withDue(result.chore, now(), timezone)`.
- `DELETE /:householdId/chores/:choreId`: `null` → 404 `Chore not found`; 204.

## Interfaces and data

| Method and path | Request | Responses |
| --- | --- | --- |
| `POST /api/households/:householdId/chores` | Step 3 fields | 201 chore (list shape with `due`) and `Location`; 400 `fields`; 401, 404, 403 (D44); 409 cap |
| `DELETE /api/households/:householdId/chores/:choreId` | none | 204; 401, 404 (household, malformed or unknown chore), 403 |
| `POST .../rooms`, `POST .../rooms/:roomId/appliances` | unchanged | new 409 `A household has at most 400 chores` |

Data: `recurrence` gains `{ type: "once" }`; a new chore's ID is a Firestore auto-ID. Declared deviation, narrower than R5's wording (SEC-9, measured in Context): bare `FREQ=MONTHLY` / `FREQ=YEARLY` refused (they need `BYDAY` or `BYMONTHDAY`), no 29–31 month days (`-1` is the last day), `BYMONTH` only yearly, `BYSETPOS` ±1–4 only with plain weekdays; R5's four examples hold. No new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `chores-write.test.js` | POST with only `title`, `roomId`, elastic recurrence → 201, `Location`, every default, `lastDoneAt: null`, `due: "today"`; the `?roomId=` list contains it; room `choreCount` = listed chores | R1, R2, R6, R9 | new |
| T2 | `chores-write.test.js` | POST with `applianceType: "fridge"` (kitchen with a fridge named in the seed), member `assignee`, `dueOn` 3 days ahead → room and appliance copies, `nextDueAt` = `startOfDay(dueOn)` | R3, R6 | new |
| T3 | `chores-write.test.js` | POST `{ type: "once" }` → stored as is, due today; POST fixed `FREQ=WEEKLY;BYDAY=MO` → `nextDueAt` Monday 7 Dec 2026 local midnight; POST bare `FREQ=WEEKLY` → Friday 11 Dec (from yesterday, D55) | R4, R5, R6 | new |
| T4 | `chores-write.test.js` | POST `{ title: "", minutes: 0 }` → 400 naming `title`, `minutes`, `roomId`, `recurrence`; unknown `roomId` → 400 `fields.roomId`; fridge in a room without one → 400 `fields.applianceType`; chore count unchanged | R7 | new |
| T5 | `chores-write.test.js` | DELETE → 204, gone from the list, its completion still there, `choreCount` n − 1; unknown and malformed (`bad.id`) IDs → 404 | R8, R9 | new |
| T6 | `chores-write.test.js` | household seeded with 400 chores → chore POST, room POST (`kitchen`), appliance POST (`fridge`) answer 409; chore count still 400 | R10 | new |
| T7 | `chores-write.test.js` | outsider POST and DELETE → 403, nothing changed; no token → 401 | R11 | new |
| T8 | `chores-validation.test.js` | rules: `FREQ=WEEKLY;BYDAY=MO` accepted; `FREQ=HOURLY`, `FREQ=WEEKLY;COUNT=3`, `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30`, the slow `FREQ=DAILY;INTERVAL=7;BYDAY=TU` and `FREQ=MONTHLY;BYDAY=MO;BYSETPOS=6`, and `FREQ=YEARLY;INTERVAL=99;BYMONTH=1;BYMONTHDAY=1` (beyond 2 years) → `fields.recurrence` | R5 | new |
| T9 | `chores-validation.test.js` | `dueOn` yesterday, `2026-02-30`, `2026-13-01` (impossible month: 400, not a thrown `RangeError`) → `fields.dueOn`; `assignee: "constructor"` and a non-member uid → `fields.assignee` | R6, R7 | new |
| T10 | `recurrence.test.js` | `nextDueAt({ type: "once" }, …)` → `null` | R4 | new |
| — | `rooms-write.test.js`, `appliances-write.test.js`, `households-write.test.js`, `households.test.js`, `catalog-build.test.js`, `recurrence.test.js` | unchanged behavior | — | existing |

Tests use `NOW = 2026-12-05T10:00:00Z` (a Saturday), `Europe/Bucharest`, file-unique uids and household IDs (TEST-4), the `call` / `seed` helpers as in `appliances-write.test.js`. The 400 chores of T6 are seeded in one batch.

Commands: `npm --prefix api test`, `npm --prefix api run lint`. Manual check: `curl -X POST` a chore with `npm --prefix api run token` (README, TEST-8; written by task-doc-updates).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | PATCH is a separate task; existing chores need no change | `chores-edit-api` |

Docs (task-doc-updates): KI-read-api-2 and TD-households-write-api-F1 close; the RRULE allow-list and `MAX_CHORES` become decisions.

## Size

- Production code: about 290 changed lines in 5 files (validation 120, store 80, routes 60, build 20, recurrence 5); new runtime dependencies: none
- Increment budget: fits, near the limit; if it grows, the cap in room and appliance POSTs moves to a follow-up with a `TODO(TD-chores-write-api-1)`

## Risks

- A rule shape slips past the allow-list and scans for seconds: the table is built from measured defaults (start days 31 Jan, 29 Feb, 15 Feb, 5 Dec); T8 covers the measured slow rules.
- Users cannot write some valid RFC 5545 rules (29–31, monthly `BYMONTH`): `-1` covers "last day of the month"; the web form (`chores-crud-ui`) offers only supported shapes.
- `dueOn` and the 2-year check use the time zone from `requireMember`, `nextDueAt` the one read in the transaction: a parallel time zone change can shift the accepted range by a day; accepted.
- A fixed rule without `dueOn` can land later than a user expects (Step 4: bare `FREQ=WEEKLY` → Friday 11 Dec from Saturday 5 Dec): the existing D55 behavior R6 names, pinned by T3; `dueOn` sets the day exactly.

## Changes since the previous version

Revision asked by the user (no critique yet):

- First due day of a fixed rule: Step 4 states that a fixed rule without `dueOn` reuses `firstDueAt` from build.js (R6), which counts from yesterday, with the bare `FREQ=WEEKLY` example; T3 pins it.
- Impossible month in `dueOn`: Step 3 orders the checks so `Date.parse` NaN (`2026-13-01`) answers 400 before `addDays` can throw a 500; T9 names the case.
