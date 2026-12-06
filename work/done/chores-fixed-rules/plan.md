---
task: chores-fixed-rules
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Custom fixed recurrences on chore POST

## Summary

Chore POST accepts `{ type: "fixed", rule }` when the rule passes a hand-written RRULE allow-list (SEC-9), `parseRule`, which returns the typed parts or `null`. A hand-written, pure `firstRuleDay` finds the rule's first day on or after the start day (`dueOn`, else today), up to today + 730, with `INTERVAL` ignored, without `rrule` and so with a bounded cost. That day is returned as `since`; no day answers 400. `buildNewChore` makes `since` the first `nextDueAt`, and `nextDueAt` in `recurrence.js` counts the rule from `since` when present, so `INTERVAL` keeps its phase. Removes TD-chores-write-api-1. No new dependency.

## Context

- `api/src/validation/chores.js`: `checkRecurrence` holds the `TODO(TD-chores-write-api-1)` placeholder; `checkDueOn` already proves `dueOn` is a real day in [today, today+730]; `collect` drops `{}` results and lists every error at once.
- `api/src/recurrence.js`: the only `rrule` user (D37); floating days (UTC midnight = a local day). `nextOccurrenceDay` uses `dtstart` = the day, so `INTERVAL` restarts at every completion.
- `api/src/catalog/build.js`: `buildNewChore` sets `nextDueAt = startOfDay(dueOn ?? today)`; `firstDueAt` (catalog, seed) calls `nextDueAt` without `since` and must not change.
- `api/src/routes/households.js` POST `/chores`: validation runs before the transaction with `today = dayKey(now(), timezone)` (API-5); the stored chore is spread back by `toChore`, so `since` reaches the response without change to `db/households.js`.
- `rrule` 2.8.1 cannot do the first-day search safely: when no day matches, it walks periods up to the year 9999 whatever the end bound, `until` or `count` (critique round 1: up to ~9.7 s for `FREQ=DAILY;BYDAY=MO;BYSETPOS=2`). Hence `firstRuleDay`.
- `rrule`'s day selection, checked with one-line commands (INTERVAL 1). The matcher copies it:
  - With no BYDAY and no BYMONTHDAY, the start day fills in: WEEKLY its weekday, MONTHLY its day of the month, YEARLY its day and (without BYMONTH) its month. `FREQ=WEEKLY;BYMONTH=3` from Sun 2026-12-06 gives 2027-03-07.
  - An ordinal BYDAY counts in the month for MONTHLY, and for YEARLY with BYMONTH; it counts in the year for YEARLY alone (`FREQ=YEARLY;BYDAY=1MO` gives 2027-01-04).
  - BYSETPOS picks from each period's selected days. MONTHLY and YEARLY periods are whole months and years, with days before the start dropped afterwards (`FREQ=MONTHLY;BYDAY=SA;BYSETPOS=1` from 2026-12-06 gives 2027-01-02). The first WEEKLY period runs from the start day to Sunday (`FREQ=WEEKLY;BYDAY=MO,FR;BYSETPOS=1` from Wed 2026-12-09 gives Fri 12-11), and later weeks run Monday to Sunday.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/rrule.js` | create | `parseRule(rule)`: the strict allow-list of R2 and R3 → typed parts or `null`; pure |
| 2 | `api/src/recurrence.js` | modify | `firstRuleDay(parts, fromDay, toDay)`, without `rrule`; `nextDueAt` counts a fixed rule from `since` when present |
| 3 | `api/src/validation/chores.js` | modify | `checkRecurrence` accepts `fixed` (parse, then first day → `since`); remove the TODO |
| 4 | `api/src/catalog/build.js` | modify | `buildNewChore`: `nextDueAt` from `recurrence.since` first |
| 5 | `api/test/rrule-validation.test.js` | create | allow-list tests |
| 6 | `api/test/chores-validation.test.js` | modify | replace the placeholder test; `since`, window, R7 |
| 7 | `api/test/recurrence.test.js` | modify | `firstRuleDay` against `rrule`; `since` keeps the phase |
| 8 | `api/test/chores-write.test.js` | modify | POST a fixed chore end to end |

## Steps

### Step 1. Allow-list (`validation/rrule.js`)

Export `parseRule(rule)` → `{ freq, byDay: [{ n, weekday }], byMonthDay: [], byMonth: [], bySetPos: [] }` (numbers; `n` 0 = no ordinal) or `null`. Order: a string of at most 200 characters (`MAX_RULE_LENGTH`); split on `;`; every part matches `^([A-Z]+)=([A-Z0-9,-]+)$` (refuses lowercase, spaces, the `RRULE:` prefix, empty parts and values); the name is a key of `PARTS` (`Object.hasOwn`, so `constructor` is refused); no name twice; `FREQ` present; each value passes its check; `BYSETPOS` only with `BYDAY`, `BYMONTHDAY` or `BYMONTH`. Numbers are `-?[1-9]\d*` (no `+`, no leading zero), checked by range on the absolute value where signed. Lists split on `,`, and an empty item fails the pattern. `INTERVAL` is checked but not returned (only `rrule` uses it, from the stored text).

```js
const FREQS = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"];
const WEEKDAY = /^(-?[1-5])?(MO|TU|WE|TH|FR|SA|SU)$/;
const NUMBER = /^-?[1-9]\d*$/;
const inRange = (text, min, max) => NUMBER.test(text) && Number(text) >= min && Number(text) <= max;
const signedIn = (text, max) => NUMBER.test(text) && Math.abs(Number(text)) <= max;
const each = (value, check) => value.split(",").every(check);

// One check per allowed part; anything else (DTSTART, COUNT, UNTIL, WKST, time parts…) is refused.
const PARTS = {
  FREQ: (value) => FREQS.includes(value),
  INTERVAL: (value) => inRange(value, 1, 99),
  // An ordinal (1SA, -1FR) means "the nth in the month or year", so only MONTHLY and YEARLY take it.
  BYDAY: (value, freq) =>
    each(value, (day) => {
      const match = WEEKDAY.exec(day);
      return match !== null && (match[1] === undefined || freq === "MONTHLY" || freq === "YEARLY");
    }),
  BYMONTHDAY: (value) => each(value, (day) => signedIn(day, 31)),
  BYMONTH: (value) => each(value, (month) => inRange(month, 1, 12)),
  BYSETPOS: (value) => each(value, (pos) => signedIn(pos, 366)),
};
```

A helper `splitParts(rule)` → `Map` of name → value, or `null` on a bad shape, an unknown name or a repeated name. `parseRule` then runs `PARTS[name](value, parts.get("FREQ"))` for each part and builds the typed result (`BYDAY` `-1FR` → `{ n: -1, weekday: "FR" }`). Each function stays under ~20 lines (JS-4).

### Step 2. `recurrence.js`

- Helpers: `floating(day)` → `new Date(`${day}T00:00:00Z`)` (also used in `nextOccurrenceDay`), `toDay(date)` → day key, `daysIn(date, "month" | "year")`, `periodEnd(freq, start)` (DAILY the day, WEEKLY the next Sunday or the day itself, MONTHLY the month's last day, YEARLY 31 December), `withDefaults(parts, date)` (the start-day fill-in in Context).
- `nextDueAt`: pass the whole recurrence: `nextOccurrenceDay(recurrence, day)`.
- Export `firstRuleDay`. It replaces v1's `firstOccurrenceDay`; the core:

```js
// The first day from `fromDay` to `toDay`, both included, that the rule selects with INTERVAL 1; null when
// none. Hand-written because rrule walks periods up to the year 9999 when no day matches (SEC-9). Here
// the walk stops after `toDay`: about 1,100 days at most for a 731-day window.
export function firstRuleDay(parts, fromDay, toDay) {
  const rule = withDefaults(parts, floating(fromDay));
  // MONTHLY and YEARLY periods are whole, so BYSETPOS counts from the 1st; rrule starts a week at dtstart.
  let start = periodStart(rule.freq, fromDay);
  while (start <= toDay) {
    const end = periodEnd(rule.freq, start);
    const days = daysBetween(start, end).filter((day) => selects(rule, floating(day)));
    const picked = rule.bySetPos.length === 0 ? days : pickPositions(days, rule.bySetPos);
    const first = picked.find((day) => day >= fromDay && day <= toDay);
    if (first !== undefined) {
      return first;
    }
    start = addDays(end, 1);
  }
  return null;
}
```

- `periodStart`: MONTHLY the 1st, YEARLY 1 January, DAILY and WEEKLY `fromDay`. `pickPositions(days, positions)`: `1` the first, `-1` the last, out of range skipped; result sorted and without duplicates.
- `selects(rule, date)`: BYMONTH contains the month; BYMONTHDAY `n` > 0 is the day, `n` < 0 counts from the month's end (−1 = last); BYDAY: the weekday matches and, with an ordinal, the day is the `n`th (from the end when negative, `Math.ceil(position / 7)`) of that weekday in the month, or in the year for YEARLY without BYMONTH. Every present part must hold (intersection).
- `nextOccurrenceDay({ rule, since }, day)`: `dtstart = since === undefined ? floating(day) : floating(since)`; `.after(floating(day))`, strictly after the day. Comment: with `since`, rrule counts INTERVAL from it; without it (catalog and seed, all INTERVAL 1) the rule starts at the day, as before.

### Step 3. `validation/chores.js`

- In `parseCreateChoreBody`, compute `const dueOn = checkDueOn(input.dueOn, today)` before `collect`, keep the key order of the `collect` object, and call `checkRecurrence(input.recurrence, { start: dueOn.value ?? today, today })`. An invalid `dueOn` reports its own error; the rule is then checked from today.
- `checkRecurrence`: the `fixed` branch calls `checkFixedRule`; remove the TODO. Only `type`, `rule` and the computed `since` are kept (R7).

```js
const RULE_ERROR =
  "Give a repeat rule: FREQ=DAILY, WEEKLY, MONTHLY or YEARLY, with INTERVAL, BYDAY, BYMONTHDAY, BYMONTH or BYSETPOS";

// Shape first (SEC-9): only an allowed rule is searched. `since` is the first rule day from `start`.
function checkFixedRule(rule, start, today) {
  const parts = parseRule(rule);
  if (parts === null) {
    return { error: RULE_ERROR };
  }
  const since = firstRuleDay(parts, start, addDays(today, MAX_DAYS_AHEAD));
  return since === null
    ? { error: `The rule has no day in the next ${MAX_DAYS_AHEAD} days` }
    : { value: { type: "fixed", rule, since } };
}
```

- Update the elastic/once fallback message to "Must be an elastic, fixed or one-off recurrence".

### Step 4. `buildNewChore`

`nextDueAt: startOfDay(fields.recurrence.since ?? dueOn ?? today, timezone)`; update its comment (a fixed chore is due on `since`). `since` is stored inside `recurrence` as the validated value; no change to `firstDueAt` or `db/households.js`.

### Step 5. Tests, then the commands below.

## Interfaces and data

- `POST /api/households/:householdId/chores`: `recurrence` may now be `{ "type": "fixed", "rule": "<allowed RRULE>" }`; other keys in it are ignored. 201 returns the chore with `recurrence: { type: "fixed", rule, since: "YYYY-MM-DD" }` and `nextDueAt` = local midnight of `since`. 400 `{ error: "Invalid chore", fields: { recurrence } }` for a refused rule or no day within 730 days.
- Data: chore `recurrence` of type `fixed` gains optional `since` (day key) on custom chores; catalog and seed fixed chores stay without it.
- Library: `parseRule(rule)` → typed parts or `null`; `firstRuleDay(parts, fromDay, toDay)` → day key or `null`.
- New dependencies: none.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `rrule-validation.test.js` | one test, a loop: each is not `null`: `FREQ=WEEKLY;BYDAY=MO`, `FREQ=MONTHLY;BYDAY=-1FR`, `FREQ=MONTHLY;BYMONTHDAY=-1`, `FREQ=MONTHLY;BYDAY=SA;BYSETPOS=1`, `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29`, `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO`; plus `FREQ=MONTHLY;BYDAY=-1FR` parses to `{ freq: "MONTHLY", byDay: [{ n: -1, weekday: "FR" }], byMonthDay: [], byMonth: [], bySetPos: [] }` | R2, R3 | new |
| T2 | `rrule-validation.test.js` | one test, a loop: each is `null`: `FREQ=HOURLY`, `FREQ=WEEKLY;COUNT=3`, `freq=weekly`, `RRULE:FREQ=WEEKLY`, `FREQ=WEEKLY;FREQ=DAILY`, `INTERVAL=2` (no FREQ), `FREQ=DAILY;INTERVAL=0`, `FREQ=WEEKLY;BYDAY=1MO`, `FREQ=YEARLY;BYMONTH=13`, `FREQ=MONTHLY;BYSETPOS=1`, `FREQ=WEEKLY;constructor=1`, a 201-character rule, a non-string | R2, R3 | new |
| T3 | `recurrence.test.js` | one test, a loop: `firstRuleDay(parseRule(rule), from, from + 730)` equals `rrule`'s first day (`new RRule({ ...parseString(rule), interval: 1, dtstart }).after(dtstart, true)`) for each start day 2026-12-06 (Sun), 2026-12-09 (Wed), 2026-12-31 and the rules: every T1 rule, `FREQ=WEEKLY`, `FREQ=MONTHLY`, `FREQ=WEEKLY;BYMONTH=3`, `FREQ=WEEKLY;BYDAY=MO,FR;BYSETPOS=1`, `FREQ=MONTHLY;BYMONTHDAY=13;BYDAY=FR`, `FREQ=YEARLY;BYDAY=-1SU`, `FREQ=YEARLY;BYDAY=1MO`, `FREQ=YEARLY;BYMONTH=1,3;BYDAY=1MO`, `FREQ=YEARLY;BYMONTH=3,6;BYSETPOS=2`. Every one of them matches within the window, so `rrule` is fast here | R4 | new |
| T4 | `chores-validation.test.js` | with today 2026-12-06: `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO` and `dueOn` 2026-12-09 → `since` `2026-12-14`; `FREQ=WEEKLY` without `dueOn` → `since` today; `{ type, rule: "FREQ=DAILY", since: "2020-01-01", x: 1 }` → exactly `{ type, rule, since: today }`; `FREQ=HOURLY` → `fields` only `recurrence` (replaces the placeholder test) | R1, R4, R7, R2 | modified |
| T5 | `chores-validation.test.js` | today 2026-12-06: Feb 29 rule → `since` `2028-02-29`; YEARLY Feb 30 → 400 `recurrence`; Feb 29 with `dueOn` 2028-03-01 → 400 `recurrence` | R6 | new |
| T6 | `chores-validation.test.js` | one test, a loop: `FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30`, `FREQ=DAILY;BYDAY=MO;BYSETPOS=2`, `FREQ=WEEKLY;BYMONTH=2;BYMONTHDAY=30` → `fields.recurrence`, and the whole loop takes under 1 s (`performance.now()`; `rrule` took 1–10 s for each, so the bound catches the C1 bug with a wide margin) | R6, SEC-9 | new |
| T7 | `recurrence.test.js` | `{ rule: "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO", since: "2026-12-14" }` after 2026-12-14, 2026-12-20 and 2026-12-27 (Bucharest) → local midnight 2026-12-28 | R5 | new |
| T8 | `chores-write.test.js` | POST `FREQ=WEEKLY;BYDAY=MO` (NOW 2026-12-05, a Saturday) with a client `since` → 201, response and stored doc `recurrence` = `{ type, rule, since: "2026-12-07" }`, `nextDueAt` local midnight of 2026-12-07, `due` `upcoming` | R1, R4, R7 | new |
| — | `recurrence.test.js` (Monday rule), `catalog-build.test.js`, `seed-*.test.js` | rules without `since` behave as before | R5 | existing |

Commands: `npm --prefix api test` and `npm --prefix api run lint` (the web is untouched; run the full `test` and `lint` from `AGENTS.md` once at the end). `grep -rn "TD-chores-write-api-1" api/src` → no match.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none; removes TD-chores-write-api-1 | — | — |

## Size

- Production code: about 145 changed lines in 4 files (`rrule.js` ~55, `recurrence.js` ~60, `chores.js` ~25, `build.js` ~3); new runtime dependencies: none
- Increment budget: fits

## Risks

- `firstRuleDay` copies `rrule`'s day selection by hand. If the two differ, `since` would not be a day `rrule` gives later. T3 compares them on the shapes where they could differ. With no BYDAY and no BYMONTHDAY the defaults come from the start day, and `since` keeps the filled-in field, so `rrule` from `since` fills in the same value.
- Its cost is bounded: at most ~1,100 days of a few comparisons per request, measured by T6.
- `nextOccurrenceDay` still calls `rrule`'s `after()` from `since`, which is open-ended. The cost grows with the chore's age, and a stored rule whose later occurrences, counted with its `INTERVAL` phase, never fall on a selected day would walk to the year 9999 (seconds). The accepted rules that match once in the window (29 February, a fifth weekday) do recur, but no code guarantees it. It runs when `nextDueAt` is computed after a completion, not on POST. Revisit in `completions-api` (for example, bound it with the same matcher and the `INTERVAL` phase).
- Validation and the transaction read "today" at different instants: `since` comes from validation, so a request across midnight can give a due day of yesterday (shown overdue). Rare and harmless; the transaction's zone is still used for `startOfDay`.
- Completing a fixed chore before `since` leaves it due on `since` (the next day strictly after the completion day). Completion semantics belong to `completions-api`; noted there.
- `rrule.parseString` accepts more than the allow-list; it is only called on stored rules that passed `parseRule` (catalog rules are trusted data).

## Changes since the previous version

| Change | Reason |
| --- | --- |
| `firstOccurrenceDay` (rrule `between`) replaced by the hand-written `firstRuleDay`, bounded by the window; Context bullet and code comment corrected | C1 |
| `isAllowedRule` → `parseRule`, which returns the typed parts the matcher needs | C1 |
| New T3 (matcher equals `rrule` on tricky shapes) and T6 (never-matching DAILY/WEEKLY rules → 400 in under 1 s) | C1 |
| Risks: the matcher's bounded cost and `rrule` parity; the open-ended `after()` from `since` | C1, suggestion 1 |
| T1 and T2 are one looped test each; tests renumbered T1–T8 | suggestion 2 |
