---
task: completions-undo
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Undo a completion

## Summary

The completion POST also stores `applied`, the schedule fields it wrote to the chore (`{}` when it only recorded). A new `DELETE .../chores/:choreId/completions/:completionId` removes the completion in one transaction, subtracts its minutes from the month's stats (never below 0) and, only when the chore still holds every value in `applied`, writes back those same fields from `previous`. Otherwise the record and its minutes go and the schedule stays.

## Context

- `api/src/completions.js`: `buildCompletion` returns `{ completion, changes }`; `changes` is `{}`, `{ lastDoneAt, nextDueAt }` or `{ nextDueAt }`. `previous` is already stored (D74).
- `api/src/db/households.js`: `createCompletion` is the model (one transaction, reads first, `tx.create`, `tx.set` with `merge` on `stats/{YYYY-MM}`); `toCompletionRecord` picks the returned fields explicitly, so a new stored field is never returned (API-9). `deleteChore` leaves completions behind (D61), hence R6.
- `api/src/routes/households.js`: `router.param` handlers run in path order after `requireMember` (D44: 401, then 404/403); `DELETE .../chores/:choreId` is the 204 pattern.
- `ID_PATTERN` (`db/firestore.js`) caps IDs at 128 characters; a completion ID is `<choreId>--<YYYY-MM-DD>`, up to 140, so `:completionId` is checked against `:choreId`, not against `ID_PATTERN`.
- Seed completions (`seed/history.js`) have the same ID, `chore`, `by` and `minutes`, but no `previous` and no `applied` (R5); the seed writes no stats.
- No test calls `buildCompletion` directly; the POST tests check the response with `deepEqual`, which also proves `applied` is not returned.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/completions.js` | modify | store `applied: changes` in the completion (R1) |
| 2 | `api/src/db/households.js` | modify | `deleteCompletion` storage function (R2–R7) |
| 3 | `api/src/routes/households.js` | modify | `router.param("completionId")` and the DELETE route (R7) |
| 4 | `api/test/completions-api.test.js` | modify | `applied` assertions and the undo tests |

## Steps

### Step 1. `applied` in `buildCompletion`

Compute `changes` before the completion object, then add `applied: changes` next to `previous`, with the same comment (internal, never returned, API-9). Nothing else changes: `changes` holds only Dates and `null`, which Firestore stores as Timestamps and `null`; `{}` is stored as an empty map.

### Step 2. `deleteCompletion` in the household store

Signature: `deleteCompletion({ householdId, choreId, completionId })`. Returns `null` (no household), `{ missing: "completion" }` or `{ deleted: true }`. One transaction (DATA-5), all reads before the first write:

1. household (`null` when gone, like `createCompletion`);
2. completion `completions/{completionId}` → `{ missing: "completion" }` when absent;
3. chore `chores/{choreId}`, only when `applied` has at least one key;
4. stats `stats/{completionId.slice(-10, -3)}` (the month of the ID's day, not of `doneAt`), only when `minutes > 0`.

Then the writes: delete the completion; restore the chore when it exists and holds every applied value; write the stats value.

```js
const { applied = {}, previous, minutes = 0, by } = completion.data();
const keys = Object.keys(applied);
// Restore only what this completion wrote (DATA-6), and only if nothing moved it since (R2, R3).
const restore =
  chore?.exists && keys.length > 0 &&
  keys.every((key) => sameInstant(chore.get(key), applied[key]));
tx.delete(completionRef);
if (restore) {
  tx.update(choreRef, Object.fromEntries(keys.map((key) => [key, previous?.[key] ?? null])));
}
if (minutes > 0) {
  // Never below 0: the seed writes completions without stats (R4, R5). Same shape as the POST.
  const current = stats.get("minutes")?.[by.uid] ?? 0;
  tx.set(statsRef, { minutes: { [by.uid]: Math.max(0, current - minutes) } }, { merge: true });
}
```

Add a private helper next to `toCompletionRecord`; a field the chore lacks counts as `null`:

```js
// Instants compared by value: Timestamps, or null for a never-set field (R2).
const sameInstant = (a, b) => (a?.toMillis() ?? null) === (b?.toMillis() ?? null);
```

Write the stats with a map key, not a dot path: `by.uid` of a seed completion is a seed uid, and a map key needs no escaping. When the stats document or the member's value is missing, the value becomes 0 (R4, "or none"). A deleted chore (R6) has no `exists`, so only the delete and the stats write run; `tx.update` on a missing chore would throw. Comment above the function: the order of reads, the return values, and why the chore is compared (a later completion, a PATCH or a time zone change, D57, all change the values).

### Step 3. The route

In `createHouseholdsRouter`, after the `choreId` param handler:

```js
// Runs after choreId, which passed ID_PATTERN: a completion ID is `<choreId>--<YYYY-MM-DD>` (D73),
// so another chore's completion or a malformed ID answers 404 before any read (R7, SEC-9).
router.param("completionId", (req, res, next, completionId) => {
  const day = completionId.slice(-10);
  if (!isDay(day) || completionId !== `${req.params.choreId}--${day}`) {
    return res.status(404).json({ error: "Completion not found" });
  }
  next();
});
```

`isDay` is the existing export of `api/src/validation/chores.js`, added to the router's import from that module; it also rejects impossible dates such as `2026-13-40`. This check is the "not the completion's chore" case of R7: the ID is derived from the chore ID, so no stored `chore.id` read is needed.

Then, after the completion POST, `router.delete("/:householdId/chores/:choreId/completions/:completionId", …)`: call `householdStore.deleteCompletion({ householdId, choreId, completionId })`; `null` → 404 `Household not found`, `missing` → 404 `Completion not found`; else `res.status(204).end()`. Comment: any member may undo any completion, of any age (scope decision; task-doc-updates records it in `docs/ARCHITECTURE.md`); the chore's schedule is checked in the store. No body is read.

## Interfaces and data

| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| DELETE | `/api/households/:householdId/chores/:choreId/completions/:completionId` | 204, no body | 401 no token; 404 unknown household, malformed or foreign `:choreId`/`:completionId`, unknown or already deleted completion; 403 non-member |

Data: completions gain `applied` (`{}`, `{ nextDueAt }` or `{ lastDoneAt, nextDueAt }`, Timestamps or `null`), internal, never returned; older and seed completions lack it (treated as `{}`). The undo can write `stats/{month}.minutes.<uid>` = 0 for a month without stats. No configuration, no new dependency. `docs/ARCHITECTURE.md` (data model, store, router, a decision for the undo rules) is updated by task-doc-updates.

## Tests

All in `api/test/completions-api.test.js`, with household IDs prefixed `completions-undo-` (TEST-4) and a local `undo(path, id, options)` helper over `call("DELETE", …)`.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `completions-api.test.js` | the `done` test also asserts stored `applied.lastDoneAt` = NOW and `applied.nextDueAt` = day +14; the "day before lastDoneAt" test asserts `applied` is `{}`; the response's `deepEqual` already excludes `applied` | R1 | existing, extended |
| T2 | same | three chores (done, skipped, postponed; seeded with `lastDoneAt` −7, `nextDueAt` today) and stats `{ MEMBER: 50 }`; MEMBER POSTs each, OWNER DELETEs each → 204, completions gone, each chore's `lastDoneAt`/`nextDueAt` equal the seeded values, `MEMBER` minutes back to 50 (subtracted from `by.uid`, not the caller) | R2, R4 | new |
| T3 | same | A (yesterday, done) then B (today, done); DELETE A → 204, chore keeps B's values; DELETE B → chore has A's values (B's `previous`) | R3 | new |
| T4 | same | done, then `PATCH` the chore with `dueOn` +3; DELETE → 204, chore keeps `nextDueAt` = day +3 and the done's `lastDoneAt` | R3 | new |
| T5 | same | two completions written directly without `previous`/`applied` (seed shape, 30 minutes), stats `{ MEMBER: 10 }` and `OWNER` absent; DELETE both → 204, chore unchanged, both values 0 | R4, R5 | new |
| T6 | same | done, then `DELETE` the chore; DELETE the completion → 204, completion gone, minutes 0 | R6 | new |
| T7 | same | after a done: unknown completion ID, the completion under another existing chore's path, a malformed ID (`x`) → 404; no token → 401; OUTSIDER → 403; then the completion, chore and stats are unchanged; a real DELETE → 204 and a second → 404 | R7 | new |

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run` (all existing tests pass, TEST-7) and `npm --prefix api run lint && npm --prefix web run lint` (nothing reported).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | | |

TD-completions-api-F1 stays open (no GET at the address); its text is updated by task-doc-updates to note the DELETE.

## Size

- Production code: about 75 changed lines in 3 files (completions.js ~5, households store ~45, router ~25); new runtime dependencies: none
- Increment budget: fits

## Risks

- A coincidence: a later write sets the chore to exactly the applied values (for example postponed to day +6, then a late-day `done` on a 7-day chore landing on the same day). The undo then restores `previous` for those keys only; with keys limited to `applied`, a newer `lastDoneAt` is never overwritten. Accepted.
- Concurrent undo of the same completion: the Admin SDK locks the documents a transaction reads, so the second undo waits, then sees the completion missing (404). No double subtraction.
- A completion ID longer than 128 characters: allowed by not applying `ID_PATTERN` to it; its characters are safe because `:choreId` passed `ID_PATTERN` and the suffix passes `isDay`.

## Changes since the previous version

Version 2 answers the suggestions of critique round 1 (no required changes), at the user's request:

| Suggestion | Change |
| --- | --- |
| Reuse `isDay` | Step 3 imports `isDay` from `validation/chores.js` instead of a new `DAY_PATTERN` |
| D60 is about rooms | Step 3's route comment cites the scope decision, recorded later by task-doc-updates |
| Transaction wording | Risks: the Admin SDK locks read documents; the second undo gets 404 |
