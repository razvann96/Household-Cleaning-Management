---
task: vacation-mode
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Vacation mode (per member, API)

## Summary

`PATCH /api/me` gains an optional `away: { from, to }` (or `null` to clear it), validated against a UTC "today" that the me router now receives from `createApp`. The plan route reads the away periods of the caller and of the other assignees and passes them to the pure `buildPlan`, which empties the plan of an away caller, hands an away member's assigned chores to the others as shared chores, and releases the chores that fell due during the absence over the next `k` days. No stored due date changes; without `away`, every plan is unchanged.

## Context

- `api/src/validation/users.js`: `parsePatchMeBody` → `collect`; `collect` keeps `null` values (only `undefined` is dropped), so `away: null` passes through as a value.
- `api/src/validation/chores.js`: `isDay` (pattern, real day); `api/src/dates.js`: `addDays`, `dayKey`.
- `api/src/db/users.js`: `toProfile` (explicit pick, API-9), `updateProfile` (one transaction, `tx.update(changes)`, DATA-5, DATA-6).
- `api/src/routes/households.js:501`: the plan route reads chores, today's completions and the caller's profile with `Promise.all`; `withDue` gives each chore `due`.
- `api/src/plan.js`: `buildPlan` filters candidates (`due` overdue/today; assignee `null` or the caller), then `rankChores` and `packChores` (D80–D82 unchanged).
- `api/src/app.js:54`: `createMeRouter({ userStore })` gets no clock today.
- `api/test/plan-api.test.js`: `OTHER` has an assigned chore but no `users/` document; the shared seed must not change (TEST-4).
- The scope's Impact lists 4 files; the clock for R2 adds `routes/me.js` and `app.js` (still within budget).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/users.js` | modify | `checkAway(input, today)`; `parsePatchMeBody(body, { today })` |
| 2 | `api/src/routes/me.js` | modify | take `now`, pass the UTC day key to the parser |
| 3 | `api/src/app.js` | modify | pass `now` to `createMeRouter` |
| 4 | `api/src/db/users.js` | modify | pick `away`; `away: null` → `FieldValue.delete()`; `getAwayPeriods(uids)` |
| 5 | `api/src/plan.js` | modify | `absences` in `buildPlan`: away caller, shared chores, spread |
| 6 | `api/src/routes/households.js` | modify | plan route reads the other assignees' periods and passes `absences` |
| 7 | `api/test/me.test.js` | modify | T1, T2; fixed `now` in its `createApp` |
| 8 | `api/test/plan.test.js` | modify | T3–T6 on `buildPlan` |
| 9 | `api/test/plan-away-api.test.js` | create | T7, T8, with their own households and uids |

## Steps

### Step 1. Validate `away`

In `validation/users.js`, import `isDay` from `./chores.js` and `addDays` from `../dates.js`; add `MAX_AWAY_DAYS = 90`, `MAX_AWAY_AHEAD = 365`. `checkAway(input, today)`: `null` → `{ value: null }`; a plain object (not an array) with exactly the keys `from` and `to` (`Object.keys` length 2, `Object.hasOwn` both), both `isDay` (type check first, SEC-9), `to >= from`, `to <= addDays(from, MAX_AWAY_DAYS - 1)`, `to >= addDays(today, -1)`, `from <= addDays(today, MAX_AWAY_AHEAD)`; else one error message. Return a rebuilt `{ from, to }`, never the input object.

```js
export function parsePatchMeBody(body, { today }) {
  const { timeBudget, locale, digestTime, away } = body ?? {};
  const parsed = collect({
    // ...the three existing checks
    away: away === undefined ? {} : checkAway(away, today),
  });
  if (parsed.value && Object.keys(parsed.value).length === 0) {
    return { fields: { body: "Give timeBudget, locale, digestTime or away" } };
  }
  return parsed;
}
```

Update the comment above it: `null` is an error on every field except `away`, where it clears the period. The old body message appears in no test (grep done).

### Step 2. Clock for the me router

`createMeRouter({ userStore, now })`; in PATCH: `parsePatchMeBody(req.body, { today: dayKey(now(), "UTC") })` (the profile has no zone, scope R2). `app.js`: `createMeRouter({ userStore, now })`.

### Step 3. Store

`toProfile` picks `away` too: `...(away && { away })` (returned only when set, like `timeBudget`). In `updateProfile`, the sentinel stays inside the module:

```js
const writes =
  changes.away === null ? { ...changes, away: FieldValue.delete() } : changes;
tx.update(ref, writes);
return toProfile(uid, { ...snapshot.data(), ...changes }); // away: null is dropped by the pick
```

Add `getAwayPeriods(uids)` → `{ [uid]: { from, to } }` for the profiles that have `away` (missing documents and profiles without it are skipped); `{}` without a read for an empty list (`getAll` needs at least one ref). It returns only the periods, never names or e-mails of other members (API-9):

```js
async getAwayPeriods(uids) {
  if (uids.length === 0) {
    return {};
  }
  const snapshots = await getDb(projectId).getAll(...uids.map(user));
  return Object.fromEntries(
    snapshots
      .filter((snapshot) => snapshot.exists && snapshot.data().away)
      .map((snapshot) => [snapshot.id, pickAway(snapshot.data().away)]),
  );
}
```

`pickAway({ from, to })` → `{ from, to }`, shared with `toProfile`.

### Step 4. Pure plan logic

Import `addDays` from `./dates.js` too (next to `DAY_MS`, `dayKey`). `validation/users.js` now imports `validation/chores.js`; neither it nor `recurrence.js` imports `users.js` or `plan.js`, so no cycle (checked). `buildPlan({ ..., absences = {} })` (absences of the caller and others; uid → `{ from, to }`):

1. `const isAwayOn = (period, day) => period !== undefined && period.from <= day && day <= period.to;` (day keys compare as strings, DATA-9).
2. Caller away today (`isAwayOn(absences[uid], today)`): return `{ day, budget, used, left, chores: [], later: [], away: absences[uid] }` — the four numbers as now, `away` only on an away day (R4).
3. `const held = heldBack({ chores, uid, period: absences[uid], today, timezone })`: a `Set` of chore IDs not yet released (R6).
4. Candidates: `due` overdue or today, not in `held`, and assignee `null`, the caller, or a member with `isAwayOn(absences[assignee], today)` (R5).
5. Rank and pack as now (R7).

```js
// The caller's chores that fell due in [from, to], released over k days after the return (R6).
function heldBack({ chores, uid, period, today, timezone }) {
  if (period === undefined || today <= period.to) {
    return new Set();
  }
  const k = Math.min(SPREAD_DAYS, daysLate(period.from, period.to) + 1);
  const missed = chores
    .filter((chore) => chore.assignee === uid && chore.nextDueAt !== null)
    .map((chore) => ({ id: chore.id, due: dayKey(new Date(chore.nextDueAt), timezone) }))
    .filter(({ due }) => period.from <= due && due <= period.to)
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.id < b.id ? -1 : 1));
  const n = missed.length;
  return new Set(
    missed
      .filter((_, i) => addDays(period.to, 1 + Math.floor((i * k) / n)) > today)
      .map(({ id }) => id),
  );
}
```

(`SPREAD_DAYS = 7`.) After `to + k` every entry day has passed, so R8 holds without a separate check. Comment the module header: an away period changes only what the plan shows, never stored dates.

### Step 5. Plan route

After the existing `Promise.all`, collect the distinct `assignee` values of the chores that are not `null` and not the caller; when there are any, `await userStore.getAwayPeriods(others)` (a second round trip only on a household with other assignees, as the scope says). `absences = { ...othersPeriods, ...(profile?.away && { [uid]: profile.away }) }`; pass `absences` to `buildPlan`.

## Interfaces and data

| Method | Path | Change |
| --- | --- | --- |
| PATCH | `/api/me` | body may hold `away: { from: "YYYY-MM-DD", to: "YYYY-MM-DD" }` or `away: null`; 400 `fields.away` per R2; 200 with the profile (`away` only when set); `fields.body` message names `away` |
| GET | `/api/me` | `away` returned when set |
| GET | `/api/households/:id/plan/today` | on the caller's away day: `chores: []`, `later: []`, `away: { from, to }`, plus `day`, `budget`, `used`, `left`; otherwise the same shape as before |

Data: optional `users/{uid}.away: { from, to }` (day keys); cleared with `FieldValue.delete()`. No migration, no new dependency. Store: `userStore.getAwayPeriods(uids)`.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/me.test.js` | PATCH `away` with `digestTime` in one body → 200, GET returns both; `away: null` alone → GET has no `away`, the rest kept | R1 | new |
| T2 | `api/test/me.test.js` | `to` < `from`, 91 days, `to` two days before the fixed UTC today, `from` 366 days ahead, extra key → 400 `fields.away`, profile unchanged; a 90-day period and `to` = yesterday pass | R2 | new |
| T3 | `api/test/plan.test.js` | caller away today → empty `chores` and `later`, `away`, `budget` kept | R4 | new |
| T4 | `api/test/plan.test.js` | another member away today → their due chore is the caller's candidate; the day after `to` it is not | R5 | new |
| T5 | `api/test/plan.test.js` | 4 chores due in a 2-day period: on `to + 1` only the first 2 (due order, ID ties) are in the plan, on `to + 2` all 4 (same input, no completion between) | R6 | new |
| T6 | `api/test/plan.test.js` | a chore due before `from` is a candidate on `to + 1`; with `to` 10 days ago the plan deep-equals the plan without `absences` | R7, R8 | new |
| T7 | `api/test/plan-away-api.test.js` | one member of two households (Europe/Bucharest and America/New_York) with a one-day period on the Bucharest day, fixed `now` where the local days differ: away and empty in Bucharest, normal in New York | R3, R4 | new |
| T8 | `api/test/plan-away-api.test.js` | another member away today (no `users/` doc for a third assignee, so missing profiles are skipped) → their chore is in the caller's plan | R5 | new |
| — | all `api/test/*.test.js` | `me.test.js`, `plan-api.test.js`, `plan.test.js` unchanged in behavior | — | existing |

Commands: `npm --prefix api test`, `npm --prefix api run lint` (the web app does not change).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none: the period is set through `PATCH /api/me` until the UI exists | web UI out of scope | vacation-mode-ui |

## Size

- Production code: about 120 changed lines in 6 files (`users.js` validation ~35, store ~25, `plan.js` ~40, route ~12, `me.js` ~4, `app.js` 1); new runtime dependencies: none
- Increment budget: fits

## Risks

- The spread is recomputed at each request: with 4 chores and `k` = 2, completing the first two on `to + 1` leaves n = 2, so one more enters that day. Accepted (the scope's formula counts the chores due in the period at plan time); T5 records no completion between calls.
- Clearing or replacing `away` in the `k` days after the return cancels the spread (it is computed from the stored period); follows from the scope, worth a hint in `vacation-mode-ui`.
- A member with a period on another household's day sees "away" by that household's local day (R3); `PATCH` checks dates against UTC only: intended by the scope.
- The chore lists still show "overdue" for spread chores (out of scope); documented by task-doc-updates.
- Extra latency: one `getAll` of at most 9 profiles, only when other members have assigned chores.

## Changes since the previous version

—
