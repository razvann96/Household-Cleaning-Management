---
task: chores-write-api
artifact: plan
version: 4               # +1 for every revision
scope_version: 1
answers_critique_round: 2   # the critique round this version answers; 0 for the first version
---

# Plan: Chores write API (create and delete)

## Summary

`POST /api/households/:householdId/chores` creates a custom chore (elastic or the new one-off type) after a pure body parser that checks every field and the first due day. One store transaction reads the household, the room with its chores and the household's chore count, then writes the chore and the room's recomputed `choreCount`. `DELETE .../chores/:choreId` removes a chore and recomputes `choreCount`. A cap of 400 chores per household (`MAX_CHORES`) is checked in chore, room and appliance POSTs. Custom fixed rules (R5) move to the follow-up `chores-fixed-rules` (decided with the user, C1); until then a `fixed` recurrence answers 400.

## Context

- `api/src/db/households.js`: `createRoom` (household read for the time zone, then a `select().limit()` cap query), private `readRoom` (room plus its `room.id` chore query, `appliance` field) reused for R3 and R9; `addAppliance` filters out existing chore IDs (`added`). The `MAX_ROOMS` comment (line 14) cites `MAX_BATCH` and becomes stale.
- `api/src/routes/households.js`: `router.param` handlers (SEC-9), conflict maps, the GET chores handler computes `due` inline.
- `api/src/validation/households.js`: `collect`, `checkName` (60 max, so a title needs its own check). `ID_PATTERN` is in `db/firestore.js`; `dayKey`, `addDays`, `startOfDay`, `dueState` in `dates.js`.
- `api/src/catalog/build.js`: `firstDueAt` sends every non-fixed type through `everyDays` arithmetic, so `once` must not reach it (NaN date); a custom chore no longer needs it (no fixed type here).
- `api/src/recurrence.js`: `nextDueAt` throws for unknown types.
- Other `recurrence.type` readers: `seed/history.js`, `seed/households.js` (catalog and seed data only, never `once`); `web/.../ChoreRow.vue` shows no text for non-elastic (TD-rooms-chores-views-3). None changes.
- Calibration (C1): `appliances-write-api` planned ~160 lines and changed 255 (`git diff --stat b64c1ee^1 b64c1ee -- api/src`); its routes took 112 lines once Prettier wrapped the `res.status().json()` chains. The Size estimate below counts that way.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/chores.js` | create | `parseCreateChoreBody`: fields, defaults, recurrence, `dueOn` |
| 2 | `api/src/recurrence.js` | modify | `once` → `null` |
| 3 | `api/src/catalog/build.js` | modify | `buildNewChore` (copies, defaults, first due day) |
| 4 | `api/src/db/households.js` | modify | `MAX_CHORES`, `createChore`, `deleteChore`, cap in `createRoom` and `addAppliance` |
| 5 | `api/src/routes/households.js` | modify | POST and DELETE chore routes, `choreId` param, `withDue` helper, cap messages |
| 6 | `api/test/chores-write.test.js` | create | HTTP tests on the emulators |
| 7 | `api/test/chores-validation.test.js` | create | pure parser tests (recurrence, `dueOn`, `assignee`) |
| 8 | `api/test/recurrence.test.js` | modify | `once` gives `null` |

## Steps

### Step 1. `recurrence.js`

In `nextDueAt`, before the throw: `if (recurrence.type === "once") return null;` (no next occurrence after it is done, R4).

### Step 2. Body parser in `validation/chores.js`

`parseCreateChoreBody(body, { actions, applianceTypes, members, today })` → `{ value }` with every default applied, or `{ fields }` (uses `collect`). `members` is `res.locals.household.members`; `today` the household's day key. Small helpers `checkInteger(value, min, max, fallback)` and `checkChoice(value, choices, fallback)` cover the numeric and enum fields (`undefined` → default). `checkChoice` serves `applianceType` (`[null, ...applianceTypes]`), `action` (`[null, ...actions]`) and `notify` alike, with no separate checks.

| Field | Check | Default |
| --- | --- | --- |
| `title` | string, trimmed, 1–80 | required |
| `roomId` | string matching `ID_PATTERN` (body IDs pass no `router.param`, SEC-9) | required |
| `recurrence` | object; `type` `elastic` with integer `everyDays` 1–365 → `{ type, everyDays }`; `once` → `{ type }` (other keys dropped); `fixed` → placeholder error (below); anything else → error | required |
| `applianceType` | `null` or in `applianceTypes` | `null` |
| `action` | `null` or in `actions` | `null` |
| `minutes` | integer 1–240 (`Number.isInteger`) | 15 |
| `effort`, `importance` | integer 1–3 | 2 |
| `notify` | `never`, `digest`, `push` | `"digest"` |
| `assignee` | `null`, or a string with `Object.hasOwn(members, assignee)` (a plain lookup accepts `"constructor"`) | `null` |
| `dueOn` | in this order: a string matching `^\d{4}-\d{2}-\d{2}$`; `Date.parse` of `<dueOn>T00:00:00Z` not NaN (`2026-13-01` gives NaN, and `addDays` would then throw a `RangeError`, a 500); `addDays(dueOn, 0) === dueOn` (`2026-02-30` parses as 2 March); `today` ≤ `dueOn` ≤ `addDays(today, 730)` (string compare). Each failure is 400 `fields.dueOn` | absent |

```javascript
function checkRecurrence(recurrence) {
  const { type, everyDays } = recurrence ?? {};
  if (type === "elastic") {
    return Number.isInteger(everyDays) && everyDays >= 1 && everyDays <= 365
      ? { value: { type, everyDays } }
      : { error: "Give everyDays, an integer from 1 to 365" };
  }
  if (type === "once") return { value: { type } };
  // TODO(TD-chores-write-api-1): custom fixed rules need the RRULE allow-list (chores-fixed-rules).
  if (type === "fixed") return { error: "Fixed repeat rules are not supported yet" };
  return { error: "Must be an elastic or one-off recurrence" };
}
```

The assignee is checked here against the household `requireMember` already read (scope constraint), so a non-member gives 400 `fields.assignee` with the other fields at once.

### Step 3. `buildNewChore` in `catalog/build.js`

Pure (JS-8): `buildNewChore({ input, room, appliance, timezone, today })` → the chore document without ID. `input` is the parsed value minus `roomId` and `applianceType`; `room` is `{ id, name }`, `appliance` `{ type, name }` or `null`, both from the stored room (R3). Spreads the fields in the order of the catalog chores, drops `dueOn`, adds `lastDoneAt: null` and `nextDueAt: startOfDay(input.dueOn ?? today, timezone)`: `dueOn` sets the day exactly, elastic and one-off without it are due today (R6). `today` is passed in by the route (the household's day key), so the function needs no clock.

### Step 4. Store: `MAX_CHORES`, `createChore`, `deleteChore`

`export const MAX_CHORES = 400;` with the comment: bounds the time zone change transaction (10 MiB, 270 s), in-memory reads (D28) and the daily plan. Update the `MAX_ROOMS` comment: it bounds the rooms list (the chores are bounded by `MAX_CHORES`). A private `choreCap = (householdId) => household(householdId).collection("chores").select().limit(MAX_CHORES)`.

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
return { chore: { id: choreRef.id, ...chore, nextDueAt: chore.nextDueAt.toISOString() } };
```

Every read comes before the first write; an early `return` writes nothing.

`deleteChore(householdId, choreId)`, one transaction: read the chore (`null` if missing), then its room (`room.id` from the chore) and that room's chore query, then delete the chore and, only when the room document exists, set `choreCount` to the query size minus 1 (`tx.update` on a missing document throws, a 500). Completions are not touched (D61). Returns `null` or `{ deleted: true }`.

Cap in `createRoom` and `addAppliance`: read `choreCap` with the other reads; after `build`, `size + chores.length > MAX_CHORES` (`added.length` for appliances) returns `{ conflict: "choreLimit" }` before any write. An appliance or room without new chores still passes at the cap.

### Step 5. Routes

- `const CHORE_LIMIT = \`A household has at most ${MAX_CHORES} chores\``; add `choreLimit: CHORE_LIMIT` to `ROOM_CONFLICTS` and `APPLIANCE_CONFLICTS`; `const ACTIONS = catalog.actions.map(({ id }) => id)` (an array of `{ id }`, as `APPLIANCE_TYPES`); `REFERENCE_ERRORS = { roomId: "Room not found in this household", applianceType: "The room has no such appliance" }`.
- `router.param("choreId")`: 404 `Chore not found` unless `ID_PATTERN` (runs after `requireMember`).
- `withDue(chore, now, timezone)` extracted from the GET handler (with its `null` guard); GET and POST use it. The second parameter is a `Date`: passing the day key string to `dueState` would throw (critique suggestion).
- `POST /:householdId/chores`: `today = dayKey(now(), household.timezone)`; parse (400 `Invalid chore` with `fields`); `createChore` with `build` calling `buildNewChore({ input, room, appliance, timezone, today })`, where `today` is recomputed with the transaction's `timezone`; `null` → 404; `missing` → 400 with `fields: { [missing]: REFERENCE_ERRORS[missing] }`; conflict → 409 `CHORE_LIMIT`; 201 with `Location` `/api/households/<id>/chores/<choreId>` and `withDue(result.chore, now(), timezone)`.
- `DELETE /:householdId/chores/:choreId`: `null` → 404 `Chore not found`; 204.

## Interfaces and data

| Method and path | Request | Responses |
| --- | --- | --- |
| `POST /api/households/:householdId/chores` | Step 2 fields | 201 chore (list shape with `due`) and `Location`; 400 `fields` (also for any `fixed` recurrence, TD-chores-write-api-1); 401, 404, 403 (D44); 409 cap |
| `DELETE /api/households/:householdId/chores/:choreId` | none | 204; 401, 404 (household, malformed or unknown chore), 403 |
| `POST .../rooms`, `POST .../rooms/:roomId/appliances` | unchanged | new 409 `A household has at most 400 chores` |

Data: `recurrence` gains `{ type: "once" }`; a new chore's ID is a Firestore auto-ID. Catalog fixed chores are unchanged. No new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `chores-write.test.js` | POST with only `title`, `roomId`, elastic recurrence → 201, `Location`, every default, `lastDoneAt: null`, `due: "today"`; the `?roomId=` list contains it; room `choreCount` = listed chores | R1, R2, R6, R9 | new |
| T2 | `chores-write.test.js` | POST with `applianceType: "fridge"` (kitchen with a fridge named in the seed), member `assignee`, `dueOn` 3 days ahead → room and appliance copies, `nextDueAt` = `startOfDay(dueOn)` | R3, R6 | new |
| T3 | `chores-write.test.js` | POST `{ type: "once" }` → stored as is, due today | R4, R6 | new |
| T4 | `chores-write.test.js` | POST `{ title: "", minutes: 0 }` → 400 naming `title`, `minutes`, `roomId`, `recurrence`; unknown `roomId` → 400 `fields.roomId`; fridge in a room without one → 400 `fields.applianceType`; chore count unchanged | R7 | new |
| T5 | `chores-write.test.js` | DELETE → 204, gone from the list, its completion still there, `choreCount` n − 1; unknown and malformed (`bad.id`) IDs → 404 | R8, R9 | new |
| T6 | `chores-write.test.js` | household seeded with 400 chores → chore POST, room POST (`kitchen`), appliance POST (`fridge`) answer 409; chore count still 400 | R10 | new |
| T7 | `chores-write.test.js` | outsider POST and DELETE → 403, nothing changed; no token → 401 | R11 | new |
| T8 | `chores-validation.test.js` | `{ type: "fixed", rule: "FREQ=WEEKLY;BYDAY=MO" }` → `fields.recurrence` (placeholder); `elastic` with `everyDays: 0` → `fields.recurrence` | R4, TD-chores-write-api-1 | new |
| T9 | `chores-validation.test.js` | `dueOn` yesterday, `2026-02-30`, `2026-13-01` (impossible month: 400, not a thrown `RangeError`) → `fields.dueOn`; `assignee: "constructor"` and a non-member uid → `fields.assignee` | R6, R7 | new |
| T10 | `recurrence.test.js` | `nextDueAt({ type: "once" }, …)` → `null` | R4 | new |
| — | `rooms-write.test.js`, `appliances-write.test.js`, `households-write.test.js`, `households.test.js`, `catalog-build.test.js`, `recurrence.test.js` | unchanged behavior | — | existing |

Tests use `NOW = 2026-12-05T10:00:00Z` (a Saturday), `Europe/Bucharest`, file-unique uids and household IDs (TEST-4), the `call` / `seed` helpers as in `appliances-write.test.js`. The 400 chores of T6 are seeded in one batch.

Commands: `npm --prefix api test`, `npm --prefix api run lint`. Manual check: `curl -X POST` a chore with `npm --prefix api run token` (README, TEST-8; written by task-doc-updates).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| `TODO(TD-chores-write-api-1)` in `checkRecurrence`: a `fixed` recurrence answers 400 "Fixed repeat rules are not supported yet". Not delivered: R4's `fixed` type, all of R5 (its "`FREQ=WEEKLY;BYDAY=MO` is accepted" criterion now answers 400), the fixed branch of R6, and "fixed" in the scope Goal | budget (C1): the RRULE allow-list is ~95 lines; the user chose to move it | `chores-fixed-rules`: the allow-list, the slow-rule measurements and tests of plan v2 (commit `1b6b3a0`), first due day through `firstDueAt` |
| PATCH | separate task; existing chores need no change | `chores-edit-api` |

`scope.md` (v1) still lists `fixed` in the Goal, R4, R5 and R6. task-testing tests those criteria as the 400 placeholder (T8), not as accepted rules; `pr.md` (task-gitops) and the roadmap entry of `chores-fixed-rules` (task-doc-updates) say that they moved.

Docs (task-doc-updates): KI-read-api-2 and TD-households-write-api-F1 close; `MAX_CHORES` becomes a decision; `chores-fixed-rules` is added to the roadmap with the moved criteria.

## Size

- Production code, counted with wrapped and blank lines (Context, calibration): validation ~95 (one `checkChoice` for the three enum fields), store ~100 (createChore ~45, deleteChore ~30, room and appliance cap ~15, constants ~10), routes ~90 (POST ~45, DELETE ~10, param ~8, constants ~10, `withDue` net ~5, imports ~5), build ~20, recurrence ~3: about 310 lines in 5 files (createChore checked against `createRoom`, 31 lines, and `addAppliance`, 36); new runtime dependencies: none
- Increment budget: fits "about 300"; the split is made (fixed rules → `chores-fixed-rules`), no further fallback planned

## Risks

- `dueOn` and the 2-year check use the time zone from `requireMember`, `nextDueAt` the one read in the transaction: a parallel time zone change can shift the accepted range by a day; accepted.
- Until `chores-fixed-rules`, a custom chore on fixed days ("every Monday") cannot be created; elastic with `everyDays: 7` and `dueOn` is the workaround.
- The routes file grows past 400 lines; acceptable for now, a split by resource is a candidate for a later refactor.

## Changes since the previous version

Round 2 suggestions, at the user's request:

- `ACTIONS` maps `catalog.actions` to IDs (Step 5).
- `checkChoice` covers `applianceType`, `action` and `notify` (Step 2); validation estimate ~95, total ~310.
- The moved `fixed` criteria of `scope.md` are named for task-testing, `pr.md` and the roadmap (Placeholders).
