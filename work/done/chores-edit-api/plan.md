---
task: chores-edit-api
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Edit a chore (PATCH)

## Summary

`PATCH /api/households/:householdId/chores/:choreId` changes the given fields of a chore in one transaction. A pure parser validates only the fields that are present. A pure `buildChoreChanges` works out the new schedule (`dueOn`, or a new recurrence counted from history). `updateChore` reads the household, the chore and at most two rooms, checks the references, writes the chore and recounts both rooms on a move. `addAppliance` stops overwriting a catalog chore ID that a moved chore already uses (R8).

## Context

- `api/src/validation/chores.js`: the POST checkers. `checkInteger`, `checkChoice` and `checkAssignee` turn `undefined` into a default, so a PATCH may run a check only for a field that is present. `checkFixedRule(rule, start, today)` already gives `since` or an error.
- `api/src/catalog/build.js`: `buildNewChore` (pure, JS-8) is the model for the new builder; `startOfDay` and `addDays` come from `dates.js`, `nextDueAt` from `recurrence.js` (elastic: day of `after` + `everyDays`).
- `api/src/db/households.js`: `createChore` and `deleteChore` set the pattern: household, then the chore, then `readRoom`, with every read before any write (DATA-5); `{ missing }` results; `choreCount` comes from the `room.id` query. `addAppliance` skips built IDs already in the room (the orphan rule).
- `api/src/routes/households.js`: the `router.param("choreId")` 404, `REFERENCE_ERRORS`, `withDue`, the POST route (today in the household's zone, recomputed in the transaction).
- Firestore SDK (checked in `node_modules/@google-cloud/firestore`): `Transaction.getAll` throws with zero refs, and `update(ref, {})` throws "At least one field must be updated".
- TD-chores-fixed-rules-F1: PATCH never calls `nextOccurrenceDay` (fixed rules use `since`; `nextDueAt` is called only for elastic), so no unbounded `rrule` walk is added.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/chores.js` | modify | shared `choreChecks`; `parsePatchChoreBody`; export `checkFixedRule` |
| 2 | `api/src/catalog/build.js` | modify | `buildChoreChanges` (scheduling for R4, R5) |
| 3 | `api/src/db/households.js` | modify | `updateChore`; `addAppliance` clash check (R8); `toIso` also takes a Date |
| 4 | `api/src/routes/households.js` | modify | the PATCH route |
| 5 | `api/test/chores-validation.test.js` | modify | parser tests |
| 6 | `api/test/chores-write.test.js` | modify | HTTP tests R1–R7, R9, R10 |
| 7 | `api/test/appliances-write.test.js` | modify | R8 test |

## Steps

### Step 1. Validation (R2, R3, R9)

In `validation/chores.js`:

1. Move the check map of `parseCreateChoreBody` into a private `choreChecks(input, context)`. It returns the `{ title: checkTitle(...), ..., dueOn }` object unchanged, so `parseCreateChoreBody` becomes `collect(choreChecks(body ?? {}, context))` and POST behaviour does not change.
2. Export `checkFixedRule` (Step 2 needs it for a stored rule).
3. Add `parsePatchChoreBody(body, context)` with the same context as POST. It keeps only the checks of the fields present in the body, so no default (assignee `null`, `minutes: 15`…) reaches a patch. An explicit `null` is checked: it is valid for `action`, `assignee` and `applianceType`, and invalid for every other field.

```js
const PATCHABLE = ["title", "action", "recurrence", "minutes", "effort", "importance",
  "notify", "assignee", "dueOn", "roomId", "applianceType"];

// Only the fields present are checked: an absent field must never take a POST default.
export function parsePatchChoreBody(body, context) {
  const input = body ?? {};
  const given = PATCHABLE.filter((field) => input[field] !== undefined);
  if (given.length === 0) {
    return { fields: { body: "Give at least one field to change" } };
  }
  const checks = choreChecks(input, context);
  return collect(Object.fromEntries(given.map((field) => [field, checks[field]])));
}
```

A body with no patchable field (`{}`, or only `nextDueAt` / `lastDoneAt`) answers 400 with `fields.body`, so the response keeps the API-4 shape.

### Step 2. Scheduling: `buildChoreChanges` (R4, R5)

In `catalog/build.js`, add an exported pure function. `stored` is the stored chore with `lastDoneAt` and `nextDueAt` as Dates (or `null`), and `today` is a day key in `timezone`. It returns `{ changes }` (chore fields, without `room` and `appliance`) or `{ fields: { dueOn } }`.

```js
// A resent recurrence equal to the stored one (since ignored) is no change: it must not reschedule.
const sameRule = (a, b) =>
  a.type === b.type && a.everyDays === b.everyDays && a.rule === b.rule;

export function buildChoreChanges({ input, stored, timezone, today }) {
  const { dueOn, recurrence: given, ...fields } = input;
  if (dueOn === undefined) {
    if (given === undefined || sameRule(given, stored.recurrence)) {
      return { changes: fields };
    }
    const nextDueAt = fromHistory(given, stored, timezone, today);
    return { changes: { ...fields, recurrence: given, nextDueAt } };
  }
  const recurrence = given ?? stored.recurrence;
  if (recurrence.type !== "fixed") {
    return { changes: { ...fields, recurrence, nextDueAt: startOfDay(dueOn, timezone) } };
  }
  // A new rule already has its since from dueOn (Step 1); the stored rule is searched again.
  const checked = given ? { value: given } : checkFixedRule(recurrence.rule, dueOn, today);
  if (checked.error) {
    return { fields: { dueOn: checked.error } };
  }
  const nextDueAt = startOfDay(checked.value.since, timezone);
  return { changes: { ...fields, recurrence: checked.value, nextDueAt } };
}
```

`fromHistory(recurrence, stored, timezone, today)`, private:

| New type | `nextDueAt` |
| --- | --- |
| fixed | `startOfDay(recurrence.since)`, the first rule day from today (Step 1) |
| elastic, `lastDoneAt` set | `nextDueAt(recurrence, stored.lastDoneAt, timezone)`, which may be overdue |
| elastic without `lastDoneAt`, and once | `stored.nextDueAt ?? startOfDay(today, timezone)` |

`recurrence` is always written whole, never through dot paths, so a change from fixed to elastic drops `rule` and `since`. Importing `checkFixedRule` from `../validation/chores.js` creates no cycle, because validation never imports `build.js`.

### Step 3. Storage: `updateChore` (R1, R6, R7)

In `db/households.js`:

1. `toIso` accepts a Timestamp, a Date or `null`: `(value?.toDate?.() ?? value)?.toISOString() ?? null`. Split `toChore(snapshot)` into `toChoreRecord(id, data)`, so the PATCH response is shaped exactly as the list's.
2. Add `updateChore({ householdId, choreId, roomId, applianceType, build })`. `roomId` and `applianceType` are `undefined` when absent. It returns `null` (no household), `{ missing: "chore" | "roomId" | "applianceType" }`, `{ fields }` (from `build`) or `{ chore }`.

Reads, in this order and all before any write (DATA-5):

1. The household (for `timezone`; a parallel time zone change conflicts with it).
2. The chore; it is `missing: "chore"` when it does not exist.
3. The rooms, but only when the place changes, so an orphan chore can still be edited:
   - `fromId = stored.room?.id`
   - `moving = roomId !== undefined && roomId !== fromId`
   - `target = roomId !== undefined ? readRoom(roomId) : applianceType ? readRoom(fromId) : null`
   - `from = moving && fromId ? readRoom(fromId) : null`

At most two room reads. `roomId` equal to the current room is not a move: one read and no count change. Two updates of one room document would leave a wrong count.

The place, from the target room (`{ id, name }` copies, DATA-3):

| `roomId` | `applianceType` | `room` | `appliance` | missing |
| --- | --- | --- | --- | --- |
| absent | absent | unchanged | unchanged | none |
| absent | `null` | unchanged | `null` | none |
| absent | a type | unchanged | `{ type, name }` from the current room | `applianceType` if the room is gone or lacks the type |
| given | absent or `null` | target copy | `null` on a move; unchanged when `roomId` is the current room and `applianceType` is absent | `roomId` if the target is gone |
| given | a type | target copy | from the target room | `roomId`, else `applianceType` |

Then:

1. Call `build({ stored: { ...data, lastDoneAt: data.lastDoneAt?.toDate() ?? null, nextDueAt: data.nextDueAt?.toDate() ?? null }, timezone })`. If it returns `{ fields }`, return that before any write.
2. Write `changes = { ...built.changes, ...place }` with `tx.update(choreRef, changes)`, only when `changes` has a key: `update` throws on `{}`, for example on a resent identical recurrence. `room` and `appliance` are whole maps.
3. On a move, `tx.update(target.roomRef, { choreCount: target.chores.length + 1 })`. When `from` exists (not an orphan), also `tx.update(from.roomRef, { choreCount: from.chores.length - 1 })`. The query was read before the write, so it still counts the chore.
4. Return `{ chore: toChoreRecord(choreId, { ...data, ...changes }) }`.

The chore ID never changes (R7), and completions are not touched.

### Step 4. Storage: `addAppliance` never overwrites (R8)

After the `choreLimit` check and before the writes, read the documents at the built IDs that are not in this room. Each one that exists belongs to a chore moved to another room, so it gets an auto-ID. The cap and the `choreCount` formula stay as they are, and the orphan rule (same room → skipped) runs first.

```js
const choresRef = household(householdId).collection("chores");
// getAll needs at least one ref. A built ID used in another room is a moved chore: never overwrite
// it (its history), give the new chore an auto-ID instead.
const taken = added.length === 0
  ? []
  : await tx.getAll(...added.map(({ id }) => choresRef.doc(id)));
tx.update(found.roomRef, changes);
added.forEach(({ id, ...chore }, index) => {
  tx.set(taken[index].exists ? choresRef.doc() : choresRef.doc(id), chore);
});
```

Update the method's comment to state the rule.

### Step 5. Route (R1, R3, R9, R10)

In `routes/households.js`, add `router.patch("/:householdId/chores/:choreId", …)`. The existing param handlers already give 401 → 404 → 403 → 404 for a malformed `choreId` (D44), so any member may call it (D60).

1. `parsePatchChoreBody(req.body, { actions: ACTIONS, applianceTypes: APPLIANCE_TYPES, members, today: dayKey(now(), timezone) })`. On `fields`, answer 400 `{ error: "Invalid chore", fields }` before any read (API-5).
2. `const { roomId, applianceType, ...input } = parsed.value`, then call `householdStore.updateChore({ householdId, choreId, roomId, applianceType, build: ({ stored, timezone: zone }) => buildChoreChanges({ input, stored, timezone: zone, today: dayKey(now(), zone) }) })`.
3. Map the result:

| Result | Response |
| --- | --- |
| `null` | 404 `Household not found` |
| `missing: "chore"` | 404 `Chore not found` |
| `missing: "roomId"` or `"applianceType"` | 400 `Invalid chore`, `fields` from `REFERENCE_ERRORS` |
| `fields` | 400 `Invalid chore`, `fields` |
| `chore` | 200 `withDue(result.chore, now(), timezone)` |

## Interfaces and data

`PATCH /api/households/:householdId/chores/:choreId`, for any member.

- Request body: any subset of `title`, `action`, `recurrence`, `minutes`, `effort`, `importance`, `notify`, `assignee`, `dueOn`, `roomId`, `applianceType`, with the POST rules. `null` means "none" for `action`, `assignee` (the shared pool) and `applianceType`. Other fields are ignored.
- 200: the chore as `GET …/chores` returns it (`id`, ISO dates, `due`).
- 400: `{ error: "Invalid chore", fields }`, where `fields.body` means nothing was patchable and `fields.dueOn` can mean the stored rule has no day in the window.
- 401, 403 and 404 (household, or chore unknown or malformed), as on the other chore routes.

The data model and the configuration do not change, and there is no new dependency. A moved catalog chore keeps its `<roomId>--<key>` ID, and a re-added appliance may then get an auto-ID chore (D63 IDs are no longer guaranteed for catalog chores). task-doc-updates records this in ARCHITECTURE.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `chores-validation.test.js` | `{ minutes: 30 }` → value is exactly `{ minutes: 30 }` (no defaults); `{ assignee: null, applianceType: null }` keeps both nulls; `{ title: "", effort: 9 }` names exactly `title` and `effort`; `{}` and `{ nextDueAt, lastDoneAt }` → `fields.body` | R2, R3 | new |
| T2 | `chores-write.test.js` | PATCH `{ minutes: 30, nextDueAt: "2020-01-01" }` on an assigned chore → 200; the body equals the listed chore; only `minutes` changed (`nextDueAt`, `assignee` kept) | R1, R2 | new |
| T3 | `chores-write.test.js` | `{ title: "", effort: 9 }` → 400 naming both; `{}` → 400; the stored chore is unchanged | R3 | new |
| T4 | `chores-write.test.js` | a weekly-Monday fixed chore with `dueOn` Wednesday 2026-12-09 → `since` and `nextDueAt` are 2026-12-14; an elastic chore with `dueOn` → that day's midnight; past `dueOn` → 400 `fields.dueOn` | R4 | new |
| T5 | `chores-write.test.js` | elastic chore done 10 days ago, `everyDays` 30 → 7 → `due` overdue; a rule change to `BYDAY=TU` → `since` 2026-12-08, `nextDueAt` matches; the same recurrence resent → `nextDueAt` unchanged | R5 | new |
| T6 | `chores-write.test.js` | a fridge chore moved to the bathroom → same ID, bathroom `room` copy, `appliance` null, `choreCount`s n − 1 and m + 1 (compared with the listed chores); unknown `roomId` → 400 `fields.roomId`, an appliance the room lacks → 400 `fields.applianceType`, nothing written; an orphan chore moved → only the new room recounted | R6, R7 | new |
| T7 | `chores-write.test.js` | a non-member `assignee` → 400 `fields.assignee`; unknown and malformed `choreId` → 404 `Chore not found` | R9 | new |
| T8 | `chores-write.test.js` | PATCH without a token → 401; by a non-member → 403; the chore is unchanged | R10 | new |
| T9 | `appliances-write.test.js` | a `kitchen--fridge-wipe-shelves` chore stored in the bathroom; POST fridge to the kitchen → the moved chore unchanged; the kitchen gets two fridge chores, one with an auto-ID; kitchen `choreCount` equals its listed chores | R8 | new |

The existing tests are not changed (TEST-7); the POST tests guard the `choreChecks` refactor, and the existing appliance tests guard the orphan rule.

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`, then `npm --prefix api run lint && npm --prefix web run lint` (nothing reported). The web app is untouched, so `build` is not needed.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| None | every requirement fits the budget | — |

## Size

- Production code: about 210 changed lines in 4 files (validation about 35, build about 50, storage about 85, route about 40); new runtime dependencies: none.
- Increment budget: fits. If the code goes over, R8 (Step 4, about 15 lines) is the part to split off, as the scope says.

## Risks

- A resent identical recurrence is read as "no change" (compared without `since`), so a PATCH with current values is a no-op as the scope asks. A deliberate re-anchoring of a fixed rule needs `dueOn`. The critique should confirm this reading.
- `dueOn` on a stored fixed rule outside the allow-list, or with no day in 730 days, answers 400 on `dueOn` (the `checkFixedRule` message). Seed rules (`FREQ=WEEKLY;BYDAY=…`, `FREQ=MONTHLY;BYMONTHDAY=1–28`) pass.
- Mixed date types (stored Timestamps, new Dates): handled by `toIso` and by converting `stored` before `build`; T2 and T5 compare the response with the list.
- "Today" is computed twice, in the route and in the transaction, as for POST. Around midnight, `dueOn` could pass the parser on a day that has just ended; this is accepted, as for POST.
