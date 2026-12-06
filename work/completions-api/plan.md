---
task: completions-api
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Complete a chore (done, partial, skipped, postponed)

## Summary

A new route `POST /api/households/:householdId/chores/:choreId/completions` validates the body before any read; one store transaction then reads the household, the chore and the day's completion, writes the completion (ID `<choreId>--<day>`, with a `previous` snapshot), moves the chore's schedule and adds the minutes to `stats/{YYYY-MM}`. The schedule rules live in a pure builder. `recurrence.js` replaces `rrule`'s open-ended `after()` with a bounded, interval-aware search over whole periods (removes TD-chores-fixed-rules-F1).

## Context

- `api/src/recurrence.js`: `nextDueAt` already returns `null` for `once` (R12); `nextOccurrenceDay` uses `rrule.after()`; `firstRuleDay` starts a WEEKLY period at `fromDay` (right for `since`, D70), so the next-day search needs whole Monday–Sunday weeks, or BYSETPOS would count within a partial week.
- `api/src/db/households.js`: transactions read first (DATA-5); `toIso`, `toDate`, `toChoreRecord` reusable; `updateChore` is the model. `FieldValue` is imported from `firebase-admin/firestore`, as in `db/users.js`.
- `api/src/routes/households.js`: `router.param("choreId")` answers 404 for a malformed ID after `requireMember` (SEC-5, SEC-9); `withDue` adds `due`.
- `api/src/validation/chores.js`: `checkDueOn` holds the real-day check; `collect` in `validation/households.js`.
- `api/src/seed/history.js`: completion shape and minutes (`partial` = `Math.round(minutes / 2)`, skipped/postponed 0).
- `api/test/rrule-validation.test.js` deep-equals `parseRule` output, so `parseRule` stays unchanged; INTERVAL is read from the rule text.
- `ID_PATTERN` (`db/firestore.js`) allows 1–128 characters; chore IDs are auto-IDs (20) or `<roomId>--<choreKey>`, so `<choreId>--<day>` fits.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/recurrence.js` | modify | bounded next-day search over whole periods with INTERVAL phase; no `rrule` import (R11) |
| 2 | `api/src/validation/chores.js` | modify | export `isDay(text)`, the real-day check, reused by `checkDueOn` |
| 3 | `api/src/validation/completions.js` | create | `parseCompletionBody(body, { today })` (R4, R5, R8, R13) |
| 4 | `api/src/completions.js` | create | pure `buildCompletion(...)`: minutes, `doneAt`, schedule changes, `previous` (R1–R6, R10, R12) |
| 5 | `api/src/db/households.js` | modify | `createCompletion({ householdId, choreId, day, build })`, one transaction (R1, R7, R9) |
| 6 | `api/src/routes/households.js` | modify | the POST route (R1, R7, R13) |
| 7 | `api/package.json`, `package-lock.json` | modify | `rrule` moves to `devDependencies`: no source imports it any more, tests keep it as the reference. Changes D37 (task-doc-updates records it) |

## Steps

### Step 1. Bounded next-day search (`recurrence.js`)

Split `firstRuleDay` into a private `searchRuleDay(rule, start, fromDay, toDay)` (the current loop, starting at period `start`, returning the first picked day in `[fromDay, toDay]`) and `firstRuleDay(parts, fromDay, toDay)` = `searchRuleDay(withDefaults(parts, floating(fromDay)), periodStart(freq, fromDay), fromDay, toDay)`, unchanged in behaviour. Add `wholePeriodStart(freq, day)`: WEEKLY the Monday of the day's week, else `periodStart`. Replace `nextOccurrenceDay`; remove `rrule`, `RRule`, `dayOf`; import `parseRule` from `./validation/rrule.js` (it imports nothing, no cycle).

```js
const SEARCH_DAYS = 731;
// The first rule day strictly after `day`, never before `since`, in a whole period a multiple of INTERVAL
// from the anchor's (rrule counts INTERVAL from dtstart, weeks from Monday); null when none in 731 days (SEC-9).
function nextOccurrenceDay({ rule, since }, day) {
  const allowed = parseRule(rule);
  if (allowed === null) {
    throw new Error(`Stored rule outside the allow-list: ${rule}`);
  }
  if (since !== undefined && since > day) {
    return since; // a rule day by construction (D70) and the anchor, period 0 (R11)
  }
  const anchor = since ?? day;
  const parts = withDefaults(allowed, floating(anchor)); // rrule fills BYDAY etc. from dtstart
  const interval = Number(/(?:^|;)INTERVAL=(\d+)/.exec(rule)?.[1] ?? 1);
  let from = addDays(day, 1);
  const toDay = addDays(from, SEARCH_DAYS);
  while (from <= toDay) {
    const start = wholePeriodStart(parts.freq, from);
    const found = searchRuleDay(parts, start, from, toDay);
    if (found === null || periodsBetween(parts.freq, anchor, found) % interval === 0) {
      return found;
    }
    from = addDays(periodEnd(parts.freq, wholePeriodStart(parts.freq, found)), 1); // next period
  }
  return null;
}
```

`periodsBetween(freq, from, to)`: DAILY the days between; WEEKLY the days between both Mondays / 7; MONTHLY `(y2·12 + m2) − (y1·12 + m1)`; YEARLY the year difference. `periodEnd` of a Monday is that week's Sunday. Update the comments above `nextDueAt` and `firstRuleDay`. Only the anchor's own week can differ from `rrule`, which starts that week at `dtstart`, for WEEKLY with BYSETPOS: the case TD-chores-fixed-rules-F2 already accepts.

### Step 2. Shared day check (`validation/chores.js`)

Export `isDay(text)`: string, `DAY_PATTERN`, not `NaN`, survives `addDays(text, 0)`. `checkDueOn` calls it, with the same range and message.

### Step 3. Body parser (`validation/completions.js`)

`parseCompletionBody(body, { today })` → `{ value: { status, on, minutes?, until? } }` or `{ fields }`, through `collect`; unknown fields ignored (API-5).

| Field | Rule | Error message |
| --- | --- | --- |
| `status` | one of `done`, `partial`, `skipped`, `postponed` | `Must be one of done, partial, skipped, postponed` |
| `on` | absent → `today`; else `isDay` and `addDays(today, -7) <= on <= today` | `Give a day as YYYY-MM-DD, from 7 days ago to today` |
| `minutes` | only for `done`/`partial`: absent → omitted; else integer 0–600 | `Give an integer from 0 to 600` |
| `until` | only for `postponed`: absent → `addDays(today, 1)`; else `isDay` and `today < until <= addDays(today, 30)` | `Give a day as YYYY-MM-DD, from tomorrow to 30 days ahead` |

For another or invalid `status`, `minutes` and `until` are neither checked nor returned.

### Step 4. Pure builder (`completions.js`)

`buildCompletion({ input, chore, by, timezone, now })` → `{ completion, changes }`; `chore` is the stored chore with `id` and `lastDoneAt`/`nextDueAt` as `Date` or `null`.

```js
const NOON_MS = 12 * 60 * 60 * 1000;
export function buildCompletion({ input: { status, on, minutes, until }, chore, by, timezone, now }) {
  // Today keeps the real instant; an earlier day gets local noon, which stays on that day (DATA-9).
  const doneAt = on === dayKey(now, timezone) ? now : new Date(startOfDay(on, timezone).getTime() + NOON_MS);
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
  const lastDay = chore.lastDoneAt && dayKey(chore.lastDoneAt, timezone);
  const changes = lastDay && on < lastDay ? {} : scheduleFor(status, chore.recurrence, doneAt, until, timezone);
  return { completion, changes };
}
```

- `minutesFor`: `done` → `minutes ?? choreMinutes`; `partial` → `minutes ?? Math.round(choreMinutes / 2)`; else 0 (R2, R8).
- `scheduleFor`: `done`/`partial` → `{ lastDoneAt: doneAt, nextDueAt: nextDueAt(recurrence, doneAt, tz) }`; `skipped` → `{ nextDueAt: nextDueAt(recurrence, doneAt, tz) }`; `postponed` → `{ nextDueAt: startOfDay(until, tz) }`. `once` gives `null` through `nextDueAt` (R12); a postponed one-off moves to `until`.

### Step 5. Store transaction (`db/households.js`)

`createCompletion({ householdId, choreId, day, build })`, one `runTransaction`, reads first (DATA-5):

| Order | Operation | Result |
| --- | --- | --- |
| 1 | `tx.get(household)` | missing → `null` (its `timezone` goes to `build`; a parallel time zone change conflicts) |
| 2 | `tx.get(chore)` | missing → `{ missing: "chore" }` |
| 3 | `tx.get(completions/<choreId>--<day>)` | exists → `{ conflict: "exists" }` (R7) |
| 4 | `build({ chore: { id, ...data, lastDoneAt: toDate(…), nextDueAt: toDate(…) }, timezone })` | `{ completion, changes }` |
| 5 | `tx.create(completionRef, completion)`; `tx.update(choreRef, changes)` only when `changes` is not empty | |
| 6 | stats, only when `completion.minutes > 0` (snippet) | |
| 7 | return `{ completion: toCompletionRecord(id, completion), chore: toChoreRecord(choreId, { ...data, ...changes }) }` | |

```js
// The month of `day`, a day key in the household's zone (R9); a map counter per member (DATA-3).
tx.set(
  ref.collection("stats").doc(day.slice(0, 7)),
  { minutes: { [completion.by.uid]: FieldValue.increment(completion.minutes) } },
  { merge: true },
);
```

Private `toCompletionRecord(id, data)`: explicit pick of `id`, `chore`, `room`, `by`, `status`, `doneAt` (ISO via `toIso`), `minutes`; never `previous` (API-9). The uid passed `ID_PATTERN` in `authenticate`, so it is a safe map key. `replaceHousehold`'s recursive delete also removes `stats`.

### Step 6. Route (`routes/households.js`)

`POST /:householdId/chores/:choreId/completions`, any member (scope constraint; task-doc-updates records it as a decision):

1. `parseCompletionBody(req.body, { today: dayKey(now(), timezone) })`, `timezone` and `members` from `res.locals.household`; `fields` → 400 `{ error: "Invalid completion", fields }` before any read.
2. `by = { uid, name: members[uid].name }`.
3. `householdStore.createCompletion({ householdId, choreId, day: value.on, build: ({ chore, timezone: zone }) => buildCompletion({ input: value, chore, by, timezone: zone, now: now() }) })`.
4. `null` → 404 `Household not found`; `missing` → 404 `Chore not found`; `conflict` → 409 `The chore already has a completion on that day`.
5. 201, `Location: /api/households/:householdId/chores/:choreId/completions/:completionId`, body `{ completion, chore: withDue(chore, now(), timezone) }`.

### Step 7. Dependency

`npm --prefix api uninstall rrule`, then `npm --prefix api install -D rrule@^2.8.1`.

## Interfaces and data

`POST /api/households/:householdId/chores/:choreId/completions`, body `{ status, on?, minutes?, until? }`:

| Status | When | Body |
| --- | --- | --- |
| 201 | recorded | `{ completion: { id, chore: { id, title }, room, by: { uid, name }, status, doneAt, minutes }, chore: { ...chore, due } }`, `Location` |
| 400 | invalid body | `{ error: "Invalid completion", fields }` (`status`, `on`, `minutes`, `until`) |
| 401 / 403 / 404 | no token / non-member / unknown household or chore | `{ error }` |
| 409 | a completion for that chore and day exists | `{ error }` |

Data: completions gain `previous: { lastDoneAt, nextDueAt }` (Timestamps or `null`, never returned); new `households/{id}/stats/{YYYY-MM}` with `minutes: { <uid>: number }`. No new dependency; `rrule` becomes a dev dependency (D37 changes).

## Tests

New `api/test/completions-api.test.js` (emulators, TEST-2, TEST-4: own uids and household IDs; `NOW` `2026-12-05T10:00:00Z`, `Europe/Bucharest`; a seed helper as in `chores-write.test.js`, whose chores also carry `minutes`, `effort`, `importance`, `notify`, `assignee`).

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `completions-api.test.js` | `done`, elastic 14 days: 201, `Location`, `completion.by` the caller, no `previous` in the response; chore `lastDoneAt` = `doneAt` = `NOW`, `nextDueAt` today + 14, `due`; stored completion has `previous`; `stats/2026-12.minutes.<uid>` = chore minutes | R1, R9, R10 | new |
| T2 | same | `partial`, 30-minute chore: minutes 15, schedule moves as `done` | R2 | new |
| T3 | same | `skipped`, elastic 7 days, with a `lastDoneAt`: `nextDueAt` today + 7, `lastDoneAt` unchanged, minutes 0 | R3 | new |
| T4 | same | `postponed` without `until`: `nextDueAt` tomorrow's local midnight, minutes 0 | R4 | new |
| T5 | same | `until` today, yesterday, today + 31 → 400 `fields.until`; no completion, chore unchanged | R4 | new |
| T6 | same | `on` yesterday: `doneAt` local noon of yesterday, `nextDueAt` from yesterday | R5 | new |
| T7 | same | `on` tomorrow and 8 days back → 400 `fields.on`; no completion | R5 | new |
| T8 | same | `lastDoneAt` yesterday, `on` 3 days ago: 201, chore `lastDoneAt` and `nextDueAt` unchanged | R6 | new |
| T9 | same | second POST, same chore and day: 409; completion, chore and month's minutes unchanged | R7 | new |
| T10 | same | `minutes: 45` stores 45; `601` and `"x"` → 400 `fields.minutes` | R8 | new |
| T11 | same | `once` chore `done`, also with `nextDueAt` already `null`: 201, `nextDueAt: null` | R12 | new |
| T12 | same | unknown `status` → 400 `fields.status`; unknown chore → 404; no token → 401; outsider → 403; no completion written | R13 | new |
| T13 | `recurrence.test.js` | `FREQ=WEEKLY;BYDAY=MO` done Sunday → Monday; done before `since` → `since`; `FREQ=WEEKLY;BYDAY=MO,FR;BYSETPOS=1` with `since` Fri 2026-12-04, done Tue 12-01 → 12-04; `FREQ=WEEKLY` with `since` a Monday, done Thursday → next Monday | R11 | new |
| T14 | `recurrence.test.js` | `FREQ=YEARLY;INTERVAL=99` with `since`, done on `since` → `null` (a walk to year 9999 would hit the test timeout) | R11 | new |
| T15 | `recurrence.test.js` | `nextDueAt` equals `rrule` (`dtstart` = `since`, real INTERVAL, `after(day)`) for the 20 shapes of the existing comparison test plus `WEEKLY;INTERVAL=2;BYDAY=MO,FR;BYSETPOS=1`, `MONTHLY;INTERVAL=3;BYMONTHDAY=-1`, `DAILY;INTERVAL=5`; `since` from `firstRuleDay` from 2026-12-01; completion days `since` + 0, 3, 9, 30. Skips a WEEKLY+BYSETPOS result in the anchor's week (TD-chores-fixed-rules-F2) | R11 | new |

Existing tests run again, unchanged: `recurrence.test.js`, `seed-generate.test.js`, `catalog-build.test.js`, `chores-write.test.js`, the chore edit tests, `rrule-validation.test.js`, `chores-validation.test.js`.

Commands: `npm --prefix api test` and `npm --prefix api run lint` (AGENTS.md); `grep -rn "from \"rrule\"" api/src` prints nothing.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | undo and room completions have no caller yet (scope) | completions-undo, room-completions |

## Size

- Production code: about 280 changed lines in 6 source files (`recurrence.js` 50, `validation/chores.js` 10, `validation/completions.js` 65, `completions.js` 55, `db/households.js` 55, `routes/households.js` 45), plus `api/package.json` as the seventh file (one line); new runtime dependencies: none
- Increment budget: fits

## Risks

- `on`, the default `until` and the completion ID come from the time zone `requireMember` read; a time zone change during the request can shift them by one day. Accepted: the ID must be known before the transaction reads it; `doneAt`, the schedule and the month use the transaction's zone.
- `previous` of a record-only completion (R6) is the chore's state then: `completions-undo` must restore it only when the chore still holds that completion's changes.
- The demo seed writes no `stats` documents; nothing reads them yet (`daily-plan-api`).

## Changes since the previous version

| Critique item | Change |
| --- | --- |
| C1 | Step 1: `nextOccurrenceDay` returns `since` when `since > day` (after the allow-list check); the search always starts at `day` + 1 with a 731-day bound. T13 adds `WEEKLY;BYDAY=MO,FR;BYSETPOS=1` done before `since` |
| Suggestion: D60 | Step 6 cites the scope constraint; task-doc-updates records the completion permission as a decision |
| Suggestion: T14 timing | T14 asserts `null` only; the test timeout bounds the search |
| Suggestion: file count | Size names `package.json` as the seventh file |
