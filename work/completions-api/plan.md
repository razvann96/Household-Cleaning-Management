---
task: completions-api
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Complete a chore (done, partial, skipped, postponed)

## Summary

A new route `POST /api/households/:householdId/chores/:choreId/completions` validates the body before any read, then one store transaction reads the household, the chore and the day's completion, writes the completion (ID `<choreId>--<day>`, with a `previous` snapshot), moves the chore's schedule and adds the minutes to `stats/{YYYY-MM}`. The schedule rules live in a pure builder. `recurrence.js` replaces `rrule`'s open-ended `after()` with a bounded, interval-aware search built on `firstRuleDay` (removes TD-chores-fixed-rules-F1).

## Context

- `api/src/recurrence.js`: `nextDueAt` already returns `null` for `once` (R12); `nextOccurrenceDay` uses `rrule.after()` (TD-chores-fixed-rules-F1); `firstRuleDay`, `withDefaults`, `periodStart`, `periodEnd` are reusable.
- `api/src/db/households.js`: transactions read first (DATA-5); `toIso`, `toDate`, `toChoreRecord` reusable; `updateChore` is the model for a household + chore transaction.
- `api/src/routes/households.js`: `router.param("choreId")` already answers 404 for a malformed ID after `requireMember` (SEC-5, SEC-9); `withDue` adds `due`.
- `api/src/validation/chores.js`: `checkDueOn` holds the real-day check (pattern, `Date.parse`, round trip); `collect` in `validation/households.js`.
- `api/src/seed/history.js`: completion shape and minutes rule (`partial` = `Math.round(minutes / 2)`, skipped/postponed 0).
- `api/test/rrule-validation.test.js` deep-equals `parseRule` output, so `parseRule` stays unchanged; INTERVAL is read from the rule text instead.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/recurrence.js` | modify | bounded next-day search with INTERVAL phase; drop the `rrule` import (R11) |
| 2 | `api/src/validation/chores.js` | modify | export `isDay(text)`, the real-day check, reused by `checkDueOn` |
| 3 | `api/src/validation/completions.js` | create | `parseCompletionBody(body, { today })` (R4, R5, R8, R13) |
| 4 | `api/src/completions.js` | create | pure `buildCompletion(...)`: minutes, `doneAt`, schedule changes, `previous` (R1–R6, R10, R12) |
| 5 | `api/src/db/households.js` | modify | `createCompletion({ householdId, choreId, day, build })`, one transaction (R1, R7, R9) |
| 6 | `api/src/routes/households.js` | modify | the POST route (R1, R7, R13) |
| 7 | `api/package.json`, `api/package-lock.json` | modify | move `rrule` to `devDependencies` (only `recurrence.test.js` uses it, as the reference) |

## Steps

### Step 1. Bounded next-day search (`recurrence.js`)

Replace `nextOccurrenceDay` and remove `import rrule`, `RRule`, `dayOf`. Import `parseRule` from `./validation/rrule.js` (no cycle: it imports nothing). The defaults are filled from the anchor (`since ?? day`, as `rrule`'s `dtstart`) before the search, because `firstRuleDay` would otherwise fill a missing BYDAY from each new `from` (`withDefaults` returns parts with BYDAY or BYMONTHDAY unchanged, so the second fill is a no-op). Weeks start on Monday, as `periodEnd` (Sunday) and `rrule`'s default `WKST=MO`.

```js
const SEARCH_DAYS = 731;
// The first rule day strictly after `day`, never before `since`, in a period a whole number of INTERVALs
// from the anchor's period (rrule counts INTERVAL from dtstart); null when none in 731 days (SEC-9).
function nextOccurrenceDay({ rule, since }, day) {
  const anchor = since ?? day;
  const allowed = parseRule(rule);
  if (allowed === null) {
    throw new Error(`Stored rule outside the allow-list: ${rule}`);
  }
  const parts = withDefaults(allowed, floating(anchor));
  const interval = Number(/(?:^|;)INTERVAL=(\d+)/.exec(rule)?.[1] ?? 1);
  let from = since !== undefined && since > day ? since : addDays(day, 1);
  const toDay = addDays(from, SEARCH_DAYS);
  while (from <= toDay) {
    const found = firstRuleDay(parts, from, toDay);
    if (found === null || periodsBetween(parts.freq, anchor, found) % interval === 0) {
      return found;
    }
    from = addDays(periodEnd(parts.freq, periodStart(parts.freq, found)), 1); // skip the period
  }
  return null;
}
```

Add `periodsBetween(freq, from, to)`: DAILY the days between; WEEKLY the days between the Mondays of both days / 7; MONTHLY `(y2·12 + m2) − (y1·12 + m1)`; YEARLY the year difference. Update the comment above `nextDueAt` and the "Hand-written because…" comment of `firstRuleDay` (it is now also the next-day search). `toDay` from `from`: a chore whose `since` is up to 730 days ahead may be completed up to 7 days before its creation day.

### Step 2. Shared day check (`validation/chores.js`)

Export `isDay(text)`: string, `DAY_PATTERN`, not `NaN`, survives `addDays(text, 0)`. `checkDueOn` calls it and keeps its range and message. No behaviour change.

### Step 3. Body parser (`validation/completions.js`)

`parseCompletionBody(body, { today })` → `{ value: { status, on, minutes?, until? } }` or `{ fields }`, through `collect`; unknown fields ignored (API-5).

| Field | Rule | Error message |
| --- | --- | --- |
| `status` | one of `done`, `partial`, `skipped`, `postponed` | `Must be one of done, partial, skipped, postponed` |
| `on` | absent → `today`; else `isDay` and `addDays(today, -7) <= on <= today` | `Give a day as YYYY-MM-DD, from 7 days ago to today` |
| `minutes` | checked only for `done`/`partial`: absent → omitted; else integer 0–600 | `Give an integer from 0 to 600` |
| `until` | checked only for `postponed`: absent → `addDays(today, 1)`; else `isDay` and `today < until <= addDays(today, 30)` | `Give a day as YYYY-MM-DD, from tomorrow to 30 days ahead` |

For another or invalid `status`, `minutes` and `until` are not checked and not returned.

### Step 4. Pure builder (`completions.js`)

`buildCompletion({ input, chore, by, timezone, now })` → `{ completion, changes }`. `chore` is the stored chore with `lastDoneAt`/`nextDueAt` as `Date` or `null`; `input` the parsed body.

```js
const NOON_MS = 12 * 60 * 60 * 1000;
export function buildCompletion({ input: { status, on, minutes, until }, chore, by, timezone, now }) {
  // Today keeps the real instant; an earlier day gets local noon, which stays on that day (DATA-9).
  const doneAt = on === dayKey(now, timezone) ? now : new Date(startOfDay(on, timezone).getTime() + NOON_MS);
  const lastDay = chore.lastDoneAt && dayKey(chore.lastDoneAt, timezone);
  const completion = {
    chore: { id: chore.id, title: chore.title },
    room: chore.room ?? null,
    by,
    status,
    doneAt,
    minutes: minutesFor(status, minutes, chore.minutes),
    previous: { lastDoneAt: chore.lastDoneAt, nextDueAt: chore.nextDueAt }, // for completions-undo (R10)
  };
  // A day before the latest completion only records: the schedule already moved past it (R6).
  if (lastDay && on < lastDay) {
    return { completion, changes: {} };
  }
  return { completion, changes: scheduleFor(status, chore.recurrence, doneAt, until, timezone) };
}
```

- `minutesFor`: `done` → `minutes ?? choreMinutes`; `partial` → `minutes ?? Math.round(choreMinutes / 2)`; else 0 (R2, R8).
- `scheduleFor`: `done`/`partial` → `{ lastDoneAt: doneAt, nextDueAt: nextDueAt(recurrence, doneAt, tz) }`; `skipped` → `{ nextDueAt: nextDueAt(recurrence, doneAt, tz) }`; `postponed` → `{ nextDueAt: startOfDay(until, tz) }` (R1–R4; `once` gives `null` through `nextDueAt`, R12; a postponed one-off moves to `until`).

### Step 5. Store transaction (`db/households.js`)

Add `import { FieldValue } from "firebase-admin/firestore"` and a private `toCompletionRecord(id, data)` (explicit pick: `id`, `chore`, `room`, `by`, `status`, `doneAt` as ISO, `minutes`; never `previous`, API-9).

```js
// One transaction, reads first (DATA-5): the household (its time zone; a parallel time zone change
// conflicts), the chore, the day's completion (one per chore per day, R7); then the completion, the
// schedule and the month's minutes (DATA-3 counter). Returns null, { missing: "chore" },
// { conflict: "exists" } or { completion, chore }.
async createCompletion({ householdId, choreId, day, build }) {
  const ref = household(householdId);
  const choreRef = ref.collection("chores").doc(choreId);
  const completionRef = ref.collection("completions").doc(`${choreId}--${day}`);
  return getDb(projectId).runTransaction(async (tx) => {
    const householdSnapshot = await tx.get(ref);
    if (!householdSnapshot.exists) return null;
    const snapshot = await tx.get(choreRef);
    if (!snapshot.exists) return { missing: "chore" };
    if ((await tx.get(completionRef)).exists) return { conflict: "exists" };
    const data = snapshot.data();
    const { completion, changes } = build({
      chore: { id: choreId, ...data, lastDoneAt: toDate(data.lastDoneAt), nextDueAt: toDate(data.nextDueAt) },
      timezone: householdSnapshot.get("timezone"),
    });
    tx.create(completionRef, completion);
    if (Object.keys(changes).length > 0) tx.update(choreRef, changes);
    if (completion.minutes > 0) {
      tx.set(ref.collection("stats").doc(day.slice(0, 7)),
        { minutes: { [completion.by.uid]: FieldValue.increment(completion.minutes) } }, { merge: true });
    }
    return { completion: toCompletionRecord(completionRef.id, completion), chore: toChoreRecord(choreId, { ...data, ...changes }) };
  });
},
```

The month comes from `day`, a day key in the household's zone (R9). The uid passed `ID_PATTERN` in `authenticate`, so it is a safe map key. `stats` is a new subcollection, removed by `replaceHousehold`'s recursive delete.

### Step 6. Route (`routes/households.js`)

`POST /:householdId/chores/:choreId/completions`, any member (D60):

1. `parseCompletionBody(req.body, { today: dayKey(now(), timezone) })` with `timezone` from `res.locals.household`; `fields` → 400 `{ error: "Invalid completion", fields }` before any read.
2. `by = { uid, name: members[uid].name }` from `res.locals.household` (scope: token and `members` map).
3. `householdStore.createCompletion({ householdId, choreId, day: value.on, build: ({ chore, timezone: zone }) => buildCompletion({ input: value, chore, by, timezone: zone, now: now() }) })`.
4. `null` → 404 `Household not found`; `missing` → 404 `Chore not found`; `conflict` → 409 `The chore already has a completion on that day`.
5. 201, `Location: /api/households/:householdId/chores/:choreId/completions/:completionId`, body `{ completion, chore: withDue(chore, now(), timezone) }`.

### Step 7. Dependency

`npm --prefix api uninstall rrule`, then `npm --prefix api install -D rrule@^2.8.1`; `grep -rn rrule api/src` finds only comments.

## Interfaces and data

`POST /api/households/:householdId/chores/:choreId/completions`, body `{ status, on?, minutes?, until? }`:

| Status | When | Body |
| --- | --- | --- |
| 201 | recorded | `{ completion: { id, chore: { id, title }, room, by: { uid, name }, status, doneAt, minutes }, chore: { ...chore, due } }`, `Location` header |
| 400 | invalid body | `{ error: "Invalid completion", fields: { status? , on?, minutes?, until? } }` |
| 401 / 403 / 404 | no token / non-member / unknown household or chore | `{ error }` |
| 409 | a completion for that chore and day exists | `{ error }` |

Data: completion documents gain `previous: { lastDoneAt, nextDueAt }` (Timestamps or `null`, never returned); new `households/{id}/stats/{YYYY-MM}` with `minutes: { <uid>: number }`. `rrule` becomes a dev dependency; no new dependency.

## Tests

New file `api/test/completions-api.test.js` (emulators, TEST-2, TEST-4: own uids and household IDs, `NOW` fixed at `2026-12-05T10:00:00Z`, `Europe/Bucharest`; seed helper as in `chores-write.test.js`).

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `completions-api.test.js` | `done` on an elastic 14-day chore: 201, `Location`, `completion.by` the caller, no `previous` in the response; stored chore `lastDoneAt` = `doneAt` = `NOW`, `nextDueAt` today + 14, `due`; stored completion has `previous`; `stats/2026-12.minutes.<uid>` = chore minutes | R1, R9, R10 | new |
| T2 | same | `partial` on a 30-minute chore: minutes 15, schedule moves as `done` | R2 | new |
| T3 | same | `skipped` on an elastic 7-day chore with a `lastDoneAt`: `nextDueAt` today + 7, `lastDoneAt` unchanged, minutes 0 | R3 | new |
| T4 | same | `postponed` without `until`: `nextDueAt` tomorrow's local midnight, minutes 0 | R4 | new |
| T5 | same | `until` today, yesterday, today + 31 → 400 `fields.until`; no completion, chore unchanged | R4 | new |
| T6 | same | `on` yesterday: `doneAt` local noon of yesterday, `nextDueAt` from yesterday | R5 | new |
| T7 | same | `on` tomorrow and 8 days back → 400 `fields.on`; no completion | R5 | new |
| T8 | same | `lastDoneAt` yesterday, `on` 3 days ago: 201, chore `lastDoneAt` and `nextDueAt` unchanged | R6 | new |
| T9 | same | second POST, same chore and day: 409; completion, chore and month's minutes unchanged | R7 | new |
| T10 | same | `{ done, minutes: 45 }` stores 45; `minutes: 601` and `"x"` → 400 `fields.minutes` | R8 | new |
| T11 | same | `once` chore `done`, also with `nextDueAt` already `null`: 201, `nextDueAt: null` | R12 | new |
| T12 | same | unknown `status` → 400 `fields.status`; unknown chore → 404; no token → 401; outsider → 403; no completion written | R13 | new |
| T13 | `recurrence.test.js` | `FREQ=WEEKLY;BYDAY=MO` done on Sunday → next day Monday; done before `since` → `since`; `FREQ=WEEKLY` with `since` on a Monday, done Thursday → next Monday (defaults from the anchor) | R11 | new |
| T14 | `recurrence.test.js` | `FREQ=YEARLY;INTERVAL=99` with `since` → `null`, in under 100 ms | R11 | new |

Existing tests run again, unchanged: `recurrence.test.js` (Monday rule, `since` phase), `seed-generate.test.js`, `catalog-build.test.js`, `chores-write.test.js` and the chore edit tests (fixed rules through `nextDueAt`), `rrule-validation.test.js`, `chores-validation.test.js` (`checkDueOn` after the refactor).

Commands: `npm --prefix api test` and `npm --prefix api run lint` (AGENTS.md); `grep -rn "from \"rrule\"" api/src` prints nothing.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | undo and room completions are follow-ups with no caller yet (scope) | completions-undo, room-completions |

## Size

- Production code: about 270 changed lines in 6 files (`recurrence.js` 40, `validation/chores.js` 10, `validation/completions.js` 65, `completions.js` 55, `db/households.js` 55, `routes/households.js` 45); new runtime dependencies: none (`rrule` moves to dev)
- Increment budget: fits

## Risks

- The new search differs from `rrule` on some rule: T13/T14 plus the existing `since`-phase and Monday tests; `firstRuleDay` is already checked against `rrule` on 20 shapes.
- `previous` of a record-only completion (R6) is the chore's state at that time: `completions-undo` must restore it only when the chore still holds that completion's changes.
- Demo households have no `stats` documents (the seed writes none): nothing reads them yet; `daily-plan-api` or the seed adds them when needed.

## Changes since the previous version

None (version 1).
