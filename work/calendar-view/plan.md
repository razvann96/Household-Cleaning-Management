---
task: calendar-view
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Calendar API (projected due days and past completions)

## Summary

A new read-only route, `GET /api/households/:householdId/calendar?from&to`, answers a member with the chores' due days projected over the range (from today on) and the completions recorded on the range's past days. A pure module `api/src/calendar.js` projects the due days from each chore's stored `nextDueAt` and recurrence, reusing `recurrence.js` for fixed rules; a query parser in `api/src/validation/calendar.js` checks the range before any read. No data model change and no write.

## Context

- `api/src/routes/households.js`: `router.param("householdId", requireMember(...))` already gives 401 → 404 → 403 for every `/:householdId/...` route (R9); `now` is injected; `plan/today` shows the read pattern (`listChores` and `listCompletionsBetween` in `Promise.all`, windows from `startOfDay`).
- `api/src/recurrence.js`: `nextOccurrenceDay({ rule, since }, day)` (private) gives the first rule day strictly after a day key, bounded to 731 days (null otherwise), with `INTERVAL` phase anchored on `since`, so it can start from any day.
- `api/src/dates.js`: `dayKey`, `addDays`, `startOfDay`, `DAY_MS` (D29, DATA-9).
- `api/src/validation/chores.js`: `isDay(text)` checks a real `YYYY-MM-DD` day and rejects arrays (repeated parameter).
- `api/src/validation/history.js`: the shape to follow for a query parser: `{ value }` or `{ fields }`, every error collected.
- `api/src/db/households.js`: `listChores` returns chores with ISO `nextDueAt` (or `null`); `listCompletionsBetween(id, from, to)` returns completion records (`id, chore, room, by, status, doneAt, minutes`), `from <= doneAt < to`.
- `docs/TECH_DEBT.md`: TD-read-api-F1 (`toChore` spreads all fields); the due entries pick their fields explicitly, so nothing new leaks (API-9).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/calendar.js` | create | `parseCalendarQuery(query, today)` → `{ value: { from, to } }` or `{ fields }` (R2) |
| 2 | `api/src/calendar.js` | create | pure `projectDue({ chores, from, to, today, timezone })` (R3–R7) and `withDay(completions, timezone)` (R8) |
| 3 | `api/src/recurrence.js` | modify | export `nextRuleDay(recurrence, day)`, a day-key wrapper of `nextOccurrenceDay` |
| 4 | `api/src/routes/households.js` | modify | the `GET /:householdId/calendar` route (R1, R8, R9) |
| 5 | `api/test/calendar.test.js` | create | unit tests of the projection |
| 6 | `api/test/calendar-api.test.js` | create | HTTP tests on the emulators |

## Steps

### Step 1. Export a day-key next rule day (`recurrence.js`)

Add, next to `nextDueAt`, an export that keeps the day keys (the projection never needs instants):

```javascript
// The first day of a fixed rule strictly after `day` (day keys), or null (none in 731 days).
export function nextRuleDay(recurrence, day) {
  return nextOccurrenceDay(recurrence, day);
}
```

`nextDueAt` is unchanged; existing recurrence tests cover `nextOccurrenceDay`.

### Step 2. Query parser (`validation/calendar.js`)

`parseCalendarQuery(query, today)`, pure (JS-8), following `parseHistoryQuery`; unknown parameters are ignored (API-5, SEC-9).

Beyond R2's list (for the critique and the user): `from` must not be more than 365 days before `today` and `to` not more than 730 days after it (`MAX_DAYS_AHEAD` of `validation/chores.js`, the farthest a due day can be set). Without a window, `to=9999-12-31` makes `addDays` return `+010000-01` (checked with `node -e`), which sorts below every day key, so the projection loops never end; year `0000` reaches `startOfDay` and a Firestore query below its minimum timestamp (500). Any member could trigger both.

```javascript
export const MAX_CALENDAR_DAYS = 42; // a 6-week month grid; bounds the work at 400 chores × 42 days
const DAYS_BACK = 365; // completions of the past year
const DAYS_AHEAD = 730; // as MAX_DAYS_AHEAD: no due day is set further

export function parseCalendarQuery({ from, to }, today) {
  const fields = {};
  // isDay rejects a repeated parameter, which Express gives as an array.
  if (!isDay(from)) fields.from = "Give a day as YYYY-MM-DD";
  else if (from < addDays(today, -DAYS_BACK)) fields.from = `Give a day at most ${DAYS_BACK} days ago`;
  if (!isDay(to)) fields.to = "Give a day as YYYY-MM-DD";
  else if (to > addDays(today, DAYS_AHEAD)) fields.to = `Give a day at most ${DAYS_AHEAD} days ahead`;
  if (fields.from === undefined && fields.to === undefined) {
    if (to < from) {
      fields.to = "Must not be before from";
    } else if (to > addDays(from, MAX_CALENDAR_DAYS - 1)) {
      fields.to = `Give at most ${MAX_CALENDAR_DAYS} days`;
    }
  }
  return Object.keys(fields).length > 0 ? { fields } : { value: { from, to } };
}
```

(Write the `if` bodies with braces, as the rest of the code does.)

### Step 3. Projection (`calendar.js`)

Pure module (JS-8, JS-4). Exports `projectDue` and `withDay`; private helpers per recurrence type.

- `firstDay = max(from, today)`; if `firstDay > to`, return `[]` (no due days in the past, R7, out of scope).
- For each chore with `nextDueAt !== null` (R6): `dueDay = dayKey(new Date(chore.nextDueAt), timezone)`, `overdue = dueDay < today`, `start = overdue ? today : dueDay` (R7).
- Days for the chore, all in `[firstDay, to]`:
  - `once`: `[start]` if in range (R6).
  - `elastic` (R4): the first day `≥ firstDay` in `start, start + n, start + 2n, …`, computed by arithmetic, not a loop from today, because `from` has no upper bound; then step `n` up to `to`.
  - `fixed` (R5): `start` if in range; then repeat `day = nextRuleDay(anchored, cursor)` from `cursor = max(start, addDays(firstDay, -1))` while `day !== null && day <= to`, with `anchored = { ...recurrence, since: recurrence.since ?? start }`. `nextOccurrenceDay` anchors the `INTERVAL` phase and fills a missing BYDAY/BYMONTHDAY from `since ?? day`, so without an explicit anchor the cursor jump could change the picked days of a rule stored without `since` (seed rules, which today always carry BYDAY or BYMONTHDAY); `since ≤ start ≤ cursor`, so its "return since" branch never fires. Starting from `firstDay - 1` keeps a far `from` cheap.
  - skipped: another type, or a fixed rule that `parseRule` refuses (`nextOccurrenceDay` throws on it), so one bad document cannot make the calendar answer 500 (as `periodDays` falls back).
- Entry: `{ day, id, title, room, assignee, minutes, importance }` picked explicitly (R3, API-9), plus `overdue: true` only on the entry on today of an overdue chore (R7).
- Sort by `day`, then chore `id` (`<`, as `byRank`), so the order is stable.

```javascript
// The first day >= firstDay in start, start + n, …: whole days between two day keys, read at UTC midnight.
function elasticDays(start, everyDays, firstDay, to) {
  const gap = Math.round((Date.parse(firstDay) - Date.parse(start)) / DAY_MS);
  const skip = gap > 0 ? Math.ceil(gap / everyDays) * everyDays : 0;
  const days = [];
  for (let day = addDays(start, skip); day <= to; day = addDays(day, everyDays)) {
    days.push(day);
  }
  return days;
}
```

`withDay(completions, timezone)`: each completion record plus `day: dayKey(new Date(doneAt), timezone)`, sorted by `doneAt` ascending (R8).

### Step 4. The route (`routes/households.js`)

After `plan/today`. The param handler has already answered 401/404/403 (R9) and read only the household, whose `timezone` gives `today` for the window. The query is checked before any chore or completion is read (SEC-9):

```javascript
// The household's calendar over [from, to]: due days from today on, completions up to today (R1).
router.get("/:householdId/calendar", async (req, res) => {
  const { timezone } = res.locals.household;
  const today = dayKey(now(), timezone); // one instant for the whole answer
  const parsed = parseCalendarQuery(req.query, today);
  if (parsed.fields) {
    return res.status(400).json({ error: "Invalid query", fields: parsed.fields });
  }
  const { from, to } = parsed.value;
  const { householdId } = req.params;
  const lastDone = to < today ? to : today;
  const [chores, completions] = await Promise.all([
    to >= today ? householdStore.listChores(householdId) : [],
    from <= lastDone
      ? householdStore.listCompletionsBetween(householdId,
          startOfDay(from, timezone), startOfDay(addDays(lastDone, 1), timezone))
      : [],
  ]);
  res.json({ from, to, timezone, today,
    due: projectDue({ chores, from, to, today, timezone }),
    done: withDay(completions, timezone) });
});
```

Windows end at the next local midnight, not +24 h, because of summer-time days (as `plan/today`). Each read runs only when its part of the range exists.

## Interfaces and data

`GET /api/households/:householdId/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD` (path: a sub-resource of the household, like `plan/today`; API-1, API-2)

| Status | Body |
| --- | --- |
| 200 | `{ from, to, timezone, today, due: [{ day, id, title, room, assignee, minutes, importance, overdue? }], done: [{ id, day, chore, room, by, status, doneAt, minutes }] }` |
| 400 | `{ error: "Invalid query", fields: { from?, to? } }` (API-4) |
| 401 / 404 / 403 | existing `authenticate` / `requireMember` answers |

`done` entries are the completion records as `GET .../completions` returns them, plus `day` (`id` and `doneAt` included so the page can key and order them). No data model change, no configuration, no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/calendar-api.test.js` | a member gets 200 with `from`, `to`, `timezone`, `today` and a seeded chore's entry with `day`, `id`, `title`, `room`, `assignee`, `minutes`, `importance`; `NOW` just after local midnight while UTC is the day before (as `plan-api.test.js`) | R1, R3 | new |
| T2 | `api/test/calendar-api.test.js` | `from=2026-02-30` → 400 `fields.from`; `to` before `from` → 400 `fields.to`; 43 days → 400 `fields.to`; repeated `from` → 400 `fields.from` | R2 | new |
| T2b | `api/test/calendar-api.test.js` | `from=9999-12-01&to=9999-12-31` → 400 `fields.to` (and answers, no hang); `from=0000-01-01` → 400 `fields.from` | R2 (window, SEC-9) | new |
| T3 | `api/test/calendar.test.js` | elastic 7-day chore due on D (D ≥ today), range D…D+20 → D, D+7, D+14; a range starting at D+10 → D+14 only | R4 | new |
| T4 | `api/test/calendar.test.js` | `FREQ=WEEKLY;BYDAY=MO`, 14-day range from a Monday → both Mondays | R5 | new |
| T5 | `api/test/calendar.test.js` | a `once` chore due on D → one entry on D; a chore with `nextDueAt: null` → none; a fixed chore with a refused stored rule → none, the others still listed | R6 | new |
| T6 | `api/test/calendar.test.js` | elastic 3-day chore due yesterday → today with `overdue: true`, then today+3 without it; nothing before today | R7 | new |
| T7 | `api/test/calendar-api.test.js` | a completion yesterday is in `done` with `day` = yesterday; one before `from` is not | R8 | new |
| T8 | `api/test/calendar-api.test.js` | a signed-in non-member → 403; no token → 401 | R9 | new |

Existing: the whole API suite (`recurrence.test.js` covers `nextOccurrenceDay`; `plan-api.test.js` and `history-api.test.js` share the router). Test data uses its own uids and household (`calendar-api-*`, TEST-4).

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run` and `npm --prefix api run lint && npm --prefix web run lint` (AGENTS.md); manual check with the emulators and `run seed`: `curl -H "Authorization: Bearer $TOKEN" "http://localhost:3000/api/households/demo-apartment/calendar?from=2026-12-01&to=2026-12-31"` → 200 with `due` from today on and `done` up to today (TEST-8; README text by task-doc-updates).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | the route stands alone until the page calls it (scope: split and placeholders) | — |

## Size

- Production code: about 140 changed lines in 4 files (validation ~30, calendar ~75, recurrence ~5, route ~30); new runtime dependencies: none
- Increment budget: fits

## Risks

- A fixed rule chained 42 times per chore × 400 chores: each `nextOccurrenceDay` stops at the first rule day, usually within one period, so the cost is bounded by the 42-day cap; a far `from` starts at `from - 1`, not today.
- A postponed or "did it yesterday" chore whose stored `nextDueAt` is not a rule day: it appears on that day, then on the rule days after it, matching what completing it there would do (scope: the stored `nextDueAt` is the next due day).
- The window (365 days back, 730 ahead) is not in the scope: if the page needs older months, widen `DAYS_BACK`; it only guards the day arithmetic.
- Days in the household's zone versus UTC: T1 runs at 00:30 local while UTC is the day before, so a UTC bug fails.
