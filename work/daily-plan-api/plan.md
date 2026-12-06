---
task: daily-plan-api
artifact: plan
version: 3
scope_version: 1
answers_critique_round: 2
---

# Plan: Daily plan within the member's time budget

## Summary

`PATCH /api/me` stores a per-weekday `timeBudget` on the profile. `GET /api/households/:householdId/plan/today` reads the household's chores, today's completions and the caller's profile. A pure `buildPlan` in the new `api/src/plan.js` then works out today's budget, the minutes already used, the due chores of the caller and the pool, their ranking (relative lateness × importance) and a greedy packing into `chores` and `later`. No new dependency and no index.

## Context

- `api/src/routes/me.js`, `api/src/db/users.js`: GET/PUT profile; `toProfile` picks fields explicitly (API-9); `upsertProfile` uses a transaction (DATA-5).
- `api/src/routes/households.js`: `requireMember` (401 → 404 → 403, SEC-5, SEC-9) sets `res.locals.household` with `timezone`; `withDue(chore, now, timezone)` gives the chores-list shape; `now` is injected.
- `api/src/db/households.js`: `listChores` (whole list, D28); `toCompletionRecord` picks `{ id, chore, room, by, status, doneAt, minutes }` (API-9). Completions store `doneAt` as a Timestamp: the real instant for today, local noon for an earlier day (Completion row of the data model in `docs/ARCHITECTURE.md`).
- `api/src/dates.js`: `dayKey`, `addDays`, `startOfDay`; `DAY_MS` is defined but not exported. The formatter cache keys on `locale|timeZone`, so no new `Intl` option set may be added under an existing locale. The weekday comes from the day key instead.
- `api/src/validation/rrule.js`: `parseRule(rule)` → `{ freq, byDay, … }` or null; INTERVAL is left out, so it is read from the text as `recurrence.js` does.
- `api/src/validation/households.js`: `collect(checks)` → `{ value }` / `{ fields }`, reused.
- `api/test/me.test.js` compares profiles with `deepEqual` through JSON: `toProfile` must omit an unset `timeBudget`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/plan.js` | create | pure `periodDays`, `rankChores`, `packChores`, `buildPlan` (JS-8) |
| 2 | `api/src/validation/users.js` | create | `parsePatchMeBody(body)` |
| 3 | `api/src/db/users.js` | modify | `timeBudget` in `toProfile` when set; `updateProfile(uid, changes)` |
| 4 | `api/src/routes/me.js` | modify | `PATCH /` |
| 5 | `api/src/db/households.js` | modify | `listCompletionsBetween(householdId, from, to)` |
| 6 | `api/src/routes/households.js` | modify | `GET /:householdId/plan/today`; router takes `userStore` |
| 7 | `api/src/app.js` | modify | pass `userStore` to `createHouseholdsRouter` |
| 8 | `api/src/dates.js` | modify | `export const DAY_MS` (one-word change) |
| 9 | `api/src/recurrence.js` | modify | import `DAY_MS` from `dates.js`; drop its own copy (line 69) |

## Steps

### Step 1. Validation (`validation/users.js`)

`parsePatchMeBody(body)`: `const { timeBudget } = body ?? {}` (unknown fields dropped, API-5). If `timeBudget === undefined`, return `{ fields: { body: "Give a timeBudget" } }`. Otherwise `collect({ timeBudget: checkTimeBudget(timeBudget) })`. The checker returns a rebuilt object in fixed key order, never the input object (SEC-9):

```js
export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]; // getUTCDay order
const MAX_MINUTES = 600;
function checkTimeBudget(input) {
  const error = `Give whole minutes from 0 to ${MAX_MINUTES} for each of mon, tue, wed, thu, fri, sat, sun`;
  if (input === null || typeof input !== "object" || Array.isArray(input)) return { error };
  const keys = Object.keys(input);
  const valid = keys.length === WEEKDAYS.length &&
    WEEKDAYS.every((day) => Object.hasOwn(input, day) &&
      Number.isInteger(input[day]) && input[day] >= 0 && input[day] <= MAX_MINUTES);
  return valid ? { value: Object.fromEntries(WEEKDAYS.map((day) => [day, input[day]])) } : { error };
}
```

### Step 2. Profile store (`db/users.js`)

- `toProfile`: `{ id, displayName, email, locale, householdIds, ...(timeBudget && { timeBudget }) }`, so the key is absent when unset.
- `updateProfile(uid, changes)`: one transaction (DATA-5). Read; if the document is missing, return null and write nothing. Otherwise `tx.update(ref, changes)` (only the given fields, DATA-6; `timeBudget` is a whole map, so the stored map is replaced) and return `toProfile(uid, { ...snapshot.data(), ...changes })`.

### Step 3. `PATCH /api/me` (`routes/me.js`)

Parse first (400 `{ error: "Invalid profile", fields }`, API-4, API-5), then `updateProfile`. On null, answer 404 `{ error: "Profile not found" }`, else 200 with the profile. So an invalid body answers 400 even without a profile.

### Step 4. Today's completions (`db/households.js`)

`listCompletionsBetween(householdId, from, to)`: `collection("completions").where("doneAt", ">=", from).where("doneAt", "<", to).get()`, mapped by `toCompletionRecord`. Both ranges are on one field, so the automatic single-field index serves it (scope option).

### Step 5. Plan logic (`plan.js`, pure)

`dates.js`: change `const DAY_MS` to `export const DAY_MS`. `recurrence.js` adds `DAY_MS` to its existing `dates.js` import and deletes its local `const DAY_MS` (same value; no behavior change, its tests cover it). `plan.js` imports `DAY_MS` and `dayKey` from `dates.js`, `WEEKDAYS` from `validation/users.js` (one list for the stored keys and the weekday lookup), and defines only `DEFAULT_BUDGET = 30`.

- `periodDays(recurrence)`: elastic → `everyDays`. fixed → `parseRule(rule)`. If that returns null, use 7 rather than throw, so one bad stored rule cannot break the plan. Otherwise `BASE[freq] × interval`, divided by `byDay.length` when freq is WEEKLY and `byDay.length > 1`, then `Math.max(1, …)`. `BASE = { DAILY: 1, WEEKLY: 7, MONTHLY: 30, YEARLY: 365 }`. `interval` comes from `/(?:^|;)INTERVAL=(\d+)/` (default 1), the same regex as `recurrence.js`. once (and any other type) → 7.
- `daysLate(dueDay, today)`: both are day keys, compared at UTC midnight. Every UTC day has 24 hours, so `Math.round((Date.parse(today) − Date.parse(dueDay)) / DAY_MS)` is exact (DATA-9).
- `rankChores(candidates, today, timezone)`: every candidate gets `dueDay = dayKey(new Date(nextDueAt), timezone)`, `late = daysLate(dueDay, today)` and `priority = ((late + 1) / periodDays(recurrence)) × importance`. Sort as below (ID ties broken with `<`, not `localeCompare`):

```js
const byRank = (a, b) =>
  b.priority - a.priority ||
  b.late - a.late ||
  a.chore.minutes - b.chore.minutes ||
  (a.chore.id < b.chore.id ? -1 : a.chore.id > b.chore.id ? 1 : 0);
```

- `packChores(ranked, left)`: walk in order; when `minutes <= remaining`, push the chore to `chores` and subtract, else push it to `later` (R10).
- `buildPlan({ chores, completions, uid, timeBudget, today, timezone })`: `today` is the day key the route already computed, so it is worked out once; `now` is not needed. `minutes ?? 0`, as `db/households.js:607` and `completions.js:85` do, so one bad document cannot make `used` NaN and push every chore to `later`:

```js
const weekday = WEEKDAYS[new Date(`${today}T00:00:00Z`).getUTCDay()];
const budget = timeBudget?.[weekday] ?? DEFAULT_BUDGET; // 30 (R5)
const used = completions.filter((c) => c.by.uid === uid)
  .reduce((sum, c) => sum + (c.minutes ?? 0), 0);
const left = Math.max(0, budget - used);
const candidates = chores.filter((chore) =>
  (chore.due === "overdue" || chore.due === "today") &&
  ((chore.assignee ?? null) === null || chore.assignee === uid));
const packed = packChores(rankChores(candidates, today, timezone), left);
return { day: today, budget, used, left, ...packed };
```

  `chores` here already carry `due` from `withDue`. Each output entry is `{ ...chore, priority }`, the chores-list shape plus `due` and `priority` (R11). Chores never hold `previous` or `applied`: those are completion fields.

### Step 6. Plan route (`routes/households.js`, `app.js`)

`createHouseholdsRouter({ householdStore, userStore, now })`; `app.js` passes the existing `userStore`. The route sits after `/:householdId/chores` and needs no new param handler: `requireMember` already guards `:householdId`.

```js
router.get("/:householdId/plan/today", async (req, res) => {
  const { timezone } = res.locals.household;
  const at = now(); // once: every part of the plan sees the same instant
  const day = dayKey(at, timezone);
  const { householdId } = req.params;
  const [chores, completions, profile] = await Promise.all([
    householdStore.listChores(householdId),
    householdStore.listCompletionsBetween(householdId,
      startOfDay(day, timezone), startOfDay(addDays(day, 1), timezone)),
    userStore.getProfile(req.user.uid),
  ]);
  res.json(buildPlan({
    chores: chores.map((chore) => withDue(chore, at, timezone)),
    completions, uid: req.user.uid, timeBudget: profile?.timeBudget, today: day, timezone,
  }));
});
```

The upper bound is the next local midnight, not +24 h, because of summer-time days. A member without a profile gets the default budget.

### Step 7. Documentation (task-doc-updates)

`README.md` gets curl examples for `PATCH /api/me` (a full `timeBudget` body) and `GET /api/households/:householdId/plan/today` (TEST-8). task-doc-updates writes them; task-development leaves `README.md` alone.

## Interfaces and data

| Method, path | Request | Responses |
| --- | --- | --- |
| `PATCH /api/me` | `{ timeBudget: { mon, tue, wed, thu, fri, sat, sun } }`, integers 0–600, all seven | 200 profile (with `timeBudget`); 400 `fields.timeBudget` or `fields.body`; 401; 404 no profile |
| `GET /api/households/:householdId/plan/today` | none | 200 `{ day: "YYYY-MM-DD", budget, used, left, chores: [Chore + due + priority], later: [...] }`; 401, 404, 403 |

Data: `users/{uid}.timeBudget` (map of seven integers), optional; `GET /api/me` returns it only when set. No new dependency, no index, no seed change.

## Tests

All emulator tests inject `now = 2026-12-04T22:30:00Z`, which is Saturday 5 December 00:30 in `Europe/Bucharest`. The UTC date and weekday (Friday the 4th) differ from the local ones, so a UTC bug fails the tests.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/plan.test.js` | `periodDays`: `FREQ=WEEKLY;BYDAY=MO,TH` → 3.5; `FREQ=MONTHLY;INTERVAL=2` → 60; elastic 10 → 10; once → 7 | R9 | new |
| T2 | `api/test/plan.test.js` | `rankChores`: two chores 3 days late with periods 7 and 30 and equal importance → the 7-day one first; equal priority → more days late first | R8 | new |
| T3 | `api/test/plan.test.js` | `packChores` with left 20 and 15, 10, 5 minutes → `chores` 15, 5; `later` 10 | R10 | new |
| T4 | `api/test/me.test.js` | PATCH valid `timeBudget` with an extra unknown field → 200 with `timeBudget` and no extra field; GET returns the same | R1, R3 | existing file |
| T5 | `api/test/me.test.js` | PATCH `mon: 700` → 400 `fields.timeBudget`; a missing day → 400; `{}` → 400 `fields.body`; stored profile unchanged | R2, R3 | existing file |
| T6 | `api/test/me.test.js` | PATCH with a valid body and no profile → 404 and `users/{uid}` still missing | R3 | existing file |
| T7 | `api/test/plan-api.test.js` | Member with `timeBudget` `sat: 90`, `fri: 10` (Friday is the UTC weekday of `now`), the other days 0. Today the caller has a 15-minute completion and another member a 20-minute one. A caller completion yesterday at 23:30 local does not count. Chores: due today (caller, 20 min), overdue (pool, 30 min), overdue pool chore of 120 min (never fits), assigned to the other member, upcoming, never due. 200: `day` `2026-12-05`, `budget` 90, `used` 15, `left` 75; `chores` holds exactly the 20 and 30 min chores, `later` the 120 min one; entries have `due`, `priority`, `title`, `room`, `minutes`, `importance`, and no `previous` or `applied` | R4–R7, R10, R11 | new |
| T8 | `api/test/plan-api.test.js` | profile without `timeBudget` → `budget` 30 | R5 | new |
| T9 | `api/test/plan-api.test.js` | outsider → 403; no token → 401 | R4 | new |

Commands, from the repository root: `npm --prefix api test` (the emulators run inside), then `npm --prefix api run lint`, which must report nothing. The web part is unchanged, so `npm --prefix web run test:unit -- --run` only runs again as part of the full `test` command before the PR.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | | |

## Size

- Production code: about 192 changed lines in 9 files (`plan.js` ~75, `validation/users.js` ~35, `users.js` ~25, `me.js` ~15, `households.js` route ~25, store ~10, `app.js` ~2, `dates.js` ~1, `recurrence.js` ~2). New runtime dependencies: none.
- Increment budget: fits.

## Risks

- The emulator does not enforce indexes, so a production index gap would go unseen. Mitigation: the query uses two range filters on the single field `doneAt`, which Firestore serves with its automatic index (scope source).
- `priority` is a float, so two chores might compare as unequal by rounding where they are equal in theory. Mitigation: the tie-breakers make the order total and deterministic, and T2 uses exact values.
- A pool chore appears in several members' plans (scope, out of scope). today-ui can show that it is shared.

## Changes since the previous version

Version 3 takes the one suggestion of critique round 2 (no required changes), at the user's request:

| Suggestion | Change |
| --- | --- |
| `recurrence.js:69` keeps its own `DAY_MS` | Files #9, Step 5: it imports the exported one |

Version 2 took the four suggestions of round 1: `minutes ?? 0` in `used`; export `DAY_MS` from `dates.js`; `buildPlan` takes `today`; curl examples in Step 7.
