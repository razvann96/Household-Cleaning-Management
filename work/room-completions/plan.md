---
task: room-completions
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Complete a room in one step

## Summary

A new route `POST /api/households/:householdId/rooms/:roomId/completions` records today's completion (`done` or `skipped`) for each listed chore of a room in one transaction. A pure parser validates the list before any read. A pure largest-remainder function splits an optional total of minutes over the done chores. The store reads the room, the chores and their today completions first, then writes. Each completion is built by the existing `buildCompletion`, so the single undo route works unchanged.

## Context

- `api/src/completions.js`: `buildCompletion({ input: { status, on, minutes }, chore, by, timezone, now })` already gives the completion (`previous`, `applied`) and the changes for `done`/`skipped`. When `minutes` is undefined, the chore's own minutes apply.
- `api/src/validation/completions.js`: `checkMinutes` (integer 0–600, optional); `collect` from `validation/households.js`; body IDs are checked against `ID_PATTERN` as `checkRoomId` does in `validation/chores.js` (SEC-9).
- `api/src/db/households.js` `createCompletion`: the single transaction to mirror (completion ID `<choreId>--<day>`, `tx.create`, `update` only for non-empty changes, the stats `set` with merge and a map key, `toCompletionRecord`/`toChoreRecord`).
- `api/src/routes/households.js`: `router.param("roomId")` already returns 404 for a malformed room ID after `requireMember`; the single POST computes `today` from `res.locals.household.timezone`; `withDue` formats the chores.
- Firestore `tx.getAll(...refs)` returns the snapshots in the order requested (`document-reader.js`: "We use the request order to sort the resulting documents"); a missing document gives `exists: false`.
- API-3: 201 normally carries `Location`. This route creates several completions, each with its own ID in the body, so the scope decides 201 without `Location`, and 200 when nothing was recorded (no resource was created).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/completions.js` | modify | `parseRoomCompletionBody(body)` (R8) |
| 2 | `api/src/completions.js` | modify | `splitMinutes(total, weights)` (R4); `buildRoomCompletions(...)` (R1–R4) |
| 3 | `api/src/db/households.js` | modify | `createRoomCompletions(...)` (R1, R5, R6, R9, R10); private `toStoredChore` shared with `createCompletion` |
| 4 | `api/src/routes/households.js` | modify | the route (R8–R10, response shape) |
| 5 | `api/test/room-completions.test.js` | create | HTTP tests and the `splitMinutes` unit test |

## Steps

### Step 1. Parser (`validation/completions.js`)

Add `export function parseRoomCompletionBody(body)` → `{ value: { chores: [{ id, status }], minutes? } }` or `{ fields }`, through `collect`. Import `ID_PATTERN` from `../db/firestore.js`. `minutes` reuses `checkMinutes`. `chores` is checked by a new private `checkRoomChores`; any failure gives one message on `fields.chores`. Each entry is picked to `{ id, status }`, and unknown fields are dropped (API-5).

```js
const ROOM_STATUSES = ["done", "skipped"];
const MAX_ROOM_CHORES = 100;

function checkRoomChores(chores) {
  const error = `Give 1 to ${MAX_ROOM_CHORES} chores, each { id, status: done | skipped }, every ID once`;
  if (!Array.isArray(chores) || chores.length < 1 || chores.length > MAX_ROOM_CHORES) {
    return { error };
  }
  const valid = chores.every(
    (entry) =>
      typeof entry === "object" && entry !== null && // null and strings fail here, never throw
      typeof entry.id === "string" && ID_PATTERN.test(entry.id) && // doc("a/b") reads elsewhere (SEC-9)
      ROOM_STATUSES.includes(entry.status),
  );
  if (!valid || new Set(chores.map(({ id }) => id)).size !== chores.length) {
    return { error };
  }
  return { value: chores.map(({ id, status }) => ({ id, status })) };
}
```

### Step 2. Split and build (`completions.js`)

`splitMinutes(total, weights)` → integer shares that add up to `total`, in the order of `weights`. All weights 0 → every weight counts as 1, so the split is equal. Each share is `floor(total × w / S)`. The leftover minutes go one by one to the largest **integer** remainders `total × w % S`, with ties in list order. All shares share the denominator `S`, so the comparison needs no floats. An empty `weights` gives `[]`.

```js
export function splitMinutes(total, weights) {
  const used = weights.every((weight) => weight === 0) ? weights.map(() => 1) : weights;
  const sum = used.reduce((a, b) => a + b, 0);
  const shares = used.map((weight) => Math.floor((total * weight) / sum));
  let left = total - shares.reduce((a, b) => a + b, 0);
  const order = used
    .map((weight, index) => ({ index, remainder: (total * weight) % sum }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of order) {
    if (left === 0) break;
    shares[index] += 1;
    left -= 1;
  }
  return shares;
}
```

`buildRoomCompletions({ entries, minutes, chores, by, day, timezone, now })`: `chores` are the stored chores still to record, in list order. `entries` give each chore's status. `done` = the chores whose entry is `done`. When `minutes` is defined, `shares = splitMinutes(minutes, done.map((c) => c.minutes ?? 0))`. Then it returns `chores.map((chore) => buildCompletion({ input: { status, on: day, minutes: share }, chore, by, timezone, now }))`. A done chore's `share` is its share, or undefined when `minutes` is absent, which gives the chore's default (R3). A skipped chore always gets 0 (R2). When `minutes` is given but no done chore is left to record (all skipped, or the done ones already completed today, R5), the minutes are dropped. Pure (JS-8).

### Step 3. Store (`db/households.js`)

First extract the date conversion that `createCompletion` does inline into a private `toStoredChore(id, data)` → `{ id, ...data, lastDoneAt: toDate(…), nextDueAt: toDate(…) }`, and use it there. Behaviour stays the same; the existing tests cover it.

Then add `createRoomCompletions({ householdId, roomId, day, choreIds, build })` as one transaction, with every read before any write (DATA-5):

```js
const snapshots = await tx.getAll(...choreRefs, ...completionRefs); // request order kept
const chores = snapshots.slice(0, choreIds.length);
const today = snapshots.slice(choreIds.length);
// The stored room.id decides, never the ID prefix: a moved chore keeps its ID (D72, R9).
const foreign = chores.filter((s) => !s.exists || s.get("room.id") !== roomId);
if (foreign.length > 0) {
  return { invalid: foreign.map((s) => s.id) };
}
const skipped = choreIds.filter((id, i) => today[i].exists); // R5
const built = build({
  chores: chores.filter((s, i) => !today[i].exists).map((s) => toStoredChore(s.id, s.data())),
  timezone: householdSnapshot.get("timezone"),
});
```

Before this, the transaction reads the household (missing → `null`), then the room `rooms/{roomId}` (missing → `{ missing: "room" }`). After it come the writes. For each `{ completion, changes }`: `tx.create` of `completions/<completion.chore.id>--<day>`, and `tx.update` of the chore only when `changes` is non-empty. Then a single stats `set` with merge on `stats/{day.slice(0, 7)}`, `minutes: { [by.uid]: FieldValue.increment(sum) }`, written only when `sum > 0` (R6). The uid comes from `built[0].completion.by`. The function returns `{ completions: built.map(toCompletionRecord), chores: built.map(toChoreRecord(id, { ...data, ...changes })), skipped }`, so `previous` and `applied` are never returned (API-9, R7). Up to 100 chores means at most 203 reads and 201 writes, inside the transaction limits (D66).

### Step 4. Route (`routes/households.js`)

`router.post("/:householdId/rooms/:roomId/completions", …)`, for any member (D60). The `roomId` and `householdId` params already answer 401/404/403 before the handler runs (R10).

1. `parseRoomCompletionBody(req.body)` runs before any read. On failure: 400 `{ error: "Invalid completion", fields }` (R8).
2. `const at = now()` is called **once**: the build callback can run again on a transaction retry, and every completion must share one instant. `day = dayKey(at, timezone)`, as in the single POST; `by = { uid, name: members[uid].name }`.
3. Call `createRoomCompletions({ householdId, roomId, day, choreIds, build: ({ chores, timezone: zone }) => buildRoomCompletions({ entries, minutes, chores, by, day, timezone: zone, now: at }) })`.
4. `null` → 404 `Household not found`. `missing` → 404 `NOT_FOUND.room`. `invalid` → 400 `{ error: "Invalid completion", fields: { chores: "Not chores of this room: <ids>" } }` (the IDs passed `ID_PATTERN`, R9).
5. Answer 201 when `completions.length > 0`, else 200, with no `Location`, and the body `{ completions, chores: chores.map((c) => withDue(c, at, timezone)), skipped }`.

## Interfaces and data

`POST /api/households/:householdId/rooms/:roomId/completions`

- Request: `{ "chores": [{ "id": "<choreId>", "status": "done" | "skipped" }], "minutes"?: 0..600 }`.
- 201 (at least one recorded) or 200 (none): `{ completions: [{ id, chore, room, by, status, doneAt, minutes }], chores: [chore with due], skipped: ["<choreId>"] }`.
- 400 `fields.chores` / `fields.minutes`; 401; 403; 404 `Household not found` / `Room not found`.

No data model change: the completion and stats shapes are those of `completions-api`. No new configuration or dependency.

## Tests

New file `api/test/room-completions.test.js` with its own uids (`room-completions-owner`, `-member`, `-outsider`) and household IDs (TEST-4). The helpers are copied from `completions-api.test.js` (`call`, `chore`, `storedChore`, `completionCount`, `monthMinutes`). Its `seed` differs: it also writes room documents `kitchen` and `bath`, and each chore carries its `room`.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `room-completions.test.js` | done chores of 10 and 20 min, no `minutes`: 201, no `Location`, two completions `<id>--<today>` by the caller with 10 and 20, each chore's `lastDoneAt`/`nextDueAt` as after the single POST, `skipped: []`, stats +30 | R1, R3, R6 | new |
| T2 | same | a 7-day elastic chore `skipped`: status `skipped`, minutes 0, `nextDueAt` today + 7, `lastDoneAt` unchanged; no stats document | R2, R6 | new |
| T3 | same | `minutes: 45` over 10/20 → 15 and 30, stats +45 | R4 | new |
| T4 | same | `splitMinutes` unit: (45,[10,20]) → [15,30]; (2,[10,10,10,10]) → [1,1,0,0]; (7,[10,20,30]) → [1,2,4] (the leftover goes to a later chore); (5,[0,0]) → [3,2]; [] → []; each sum equals the total | R4 | new |
| T5 | same | A completed today by the single POST, then A, B posted with `minutes: 30`: 201, only B recorded with all 30, `skipped: ["A"]`, A's completion and schedule unchanged; posting A, B again → 200 with empty `completions` and `chores` | R5 | new |
| T6 | same | a room completion removed by the single `DELETE .../chores/:choreId/completions/:completionId` → 204, the chore's schedule and the month's minutes restored | R7 | new |
| T7 | same | missing `chores`, `[]`, a duplicate ID, `[null]`, an ID with `/`, `status: "partial"`, `minutes: 601` → 400 on `fields.chores` / `fields.minutes`; no completion written | R8 | new |
| T8 | same | a chore `kitchen--x` whose `room.id` is `bath`, posted to `kitchen` → 400 `fields.chores`; a chore of another room and an unknown ID in a list with a valid one → 400, nothing written for any chore; `bath--y`, moved to `kitchen`, posted to `kitchen` → 201 | R9 | new |
| T9 | same | an unknown room → 404; no token → 401; an outsider → 403; nothing written | R10 | new |
| — | `api/test/completions-api.test.js` | single POST and undo, rerun because `createCompletion` now uses `toStoredChore` | R1, R7 | existing |

Commands: `npm --prefix api test` and `npm --prefix api run lint` (the web part is unchanged).

## Placeholders and tech debt

None.

## Size

- Production code: about 170 changed lines in 4 files (parser ~30, split and build ~40, store ~60, route ~40); new runtime dependencies: none.
- Increment budget: fits.

## Risks

- Misaligned snapshots from `getAll`: the SDK sorts by request order, and duplicates are refused by the parser before any read.
- A transaction retry runs `build` again: it is pure and uses the single `at`, so a retry gives the same result.
- The household time zone changes between `requireMember` and the transaction: `day` comes from the first read, as in the single POST (accepted there).

## Changes since the previous version

—
