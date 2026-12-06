---
task: chores-fixed-rules
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Custom fixed recurrences on chore POST

## Summary

Chore POST accepts `{ type: "fixed", rule }` when the rule passes a hand-written RRULE allow-list (SEC-9) in a new pure module. The validator also finds the rule's first day on or after the start day (`dueOn`, else today) within 730 days, with `INTERVAL` ignored, and returns it as `since`; no day there answers 400. `buildNewChore` makes that day the first `nextDueAt`, and `nextDueAt` in `recurrence.js` counts the rule from `since` when present, so `INTERVAL` keeps its phase. Removes TD-chores-write-api-1. No new dependency.

## Context

- `api/src/validation/chores.js`: `checkRecurrence` holds the `TODO(TD-chores-write-api-1)` placeholder; `checkDueOn` already proves `dueOn` is a real day in [today, today+730]; `collect` drops `{}` results and lists every error at once.
- `api/src/recurrence.js`: the only `rrule` user (D37); floating days (UTC midnight = a local day), `nextOccurrenceDay` uses `dtstart` = the day, so `INTERVAL` restarts at every completion.
- `api/src/catalog/build.js`: `buildNewChore` sets `nextDueAt = startOfDay(dueOn ?? today)`; `firstDueAt` (catalog, seed) calls `nextDueAt` without `since` and must not change.
- `api/src/routes/households.js` POST `/chores`: validation runs before the transaction with `today = dayKey(now(), timezone)` (API-5); the stored chore is spread back by `toChore`, so `since` reaches the response without change to `db/households.js`.
- Checked with one-line commands on `rrule` 2.8.1: `between(start, end, true, (d, n) => n < 1)` returns at most one day and stops; `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30` over 730 days returns `[]` in ~70 ms; `FREQ=WEEKLY` with no BY part returns `dtstart`'s day; `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO` with `interval: 1` from Wed 2026-12-09 returns 2026-12-14.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/rrule.js` | create | `isAllowedRule(rule)`: the strict allow-list of R2 and R3, pure, no `rrule` |
| 2 | `api/src/recurrence.js` | modify | `firstOccurrenceDay(rule, fromDay, toDay)`; `nextDueAt` counts a fixed rule from `since` when present |
| 3 | `api/src/validation/chores.js` | modify | `checkRecurrence` accepts `fixed` (shape, then first day → `since`); remove the TODO |
| 4 | `api/src/catalog/build.js` | modify | `buildNewChore`: `nextDueAt` from `recurrence.since` first |
| 5 | `api/test/rrule-validation.test.js` | create | allow-list tests |
| 6 | `api/test/chores-validation.test.js` | modify | replace the placeholder test; `since`, window, R7 |
| 7 | `api/test/recurrence.test.js` | modify | `since` keeps the phase |
| 8 | `api/test/chores-write.test.js` | modify | POST a fixed chore end to end |

## Steps

### Step 1. Allow-list (`validation/rrule.js`)

Export `isAllowedRule(rule)` → boolean. Order: a string of at most 200 characters (`MAX_RULE_LENGTH`); split on `;`; every part matches `^([A-Z]+)=([A-Z0-9,-]+)$` (refuses lowercase, spaces, `RRULE:` prefix, empty parts and values); the name is a key of `PARTS` (`Object.hasOwn`, so `constructor` is refused); no name twice; `FREQ` present; then each value passes its check, with `FREQ` known; `BYSETPOS` only with `BYDAY`, `BYMONTHDAY` or `BYMONTH`. Numbers are `-?[1-9]\d*` (no `+`, no leading zero), checked by range on the absolute value where signed. Lists split on `,`, and an empty item fails the pattern.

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

`isAllowedRule` builds a `Map` of name → value while checking shape, name and duplicates, then runs `PARTS[name](value, parts.get("FREQ"))` for each part (JS-4: keep it under ~20 lines; a helper `parseParts(rule)` → `Map` or `null` is fine).

### Step 2. `recurrence.js`

- Add a helper `floating(day)` → `new Date(`${day}T00:00:00Z`)` and use it in `nextOccurrenceDay`.
- `nextDueAt`: pass the whole recurrence: `nextOccurrenceDay(recurrence, day)`.
- Export `firstOccurrenceDay`:

```js
// The first day from `fromDay` to `toDay`, both included, that matches the rule's BY parts; null when
// none. INTERVAL is ignored: the day found becomes `since`, from which later occurrences are counted.
// Bounded by `toDay`, so a rule that never matches (30 February) costs one window, not rrule's 9999 years.
export function firstOccurrenceDay(rule, fromDay, toDay) {
  const dtstart = floating(fromDay);
  const [first] = new RRule({ ...RRule.parseString(rule), interval: 1, dtstart })
    .between(dtstart, floating(toDay), true, (_, count) => count < 1);
  return first ? first.toISOString().slice(0, 10) : null;
}

// With `since`, rrule counts INTERVAL from it, so "every 2 weeks" keeps its weeks after each completion;
// without it (catalog and seed chores, all INTERVAL 1) the rule starts at the day itself, as before.
function nextOccurrenceDay({ rule, since }, day) {
  const after = floating(day);
  const dtstart = since === undefined ? after : floating(since);
  const next = new RRule({ ...RRule.parseString(rule), dtstart }).after(after); // strictly after the day
  return next?.toISOString().slice(0, 10) ?? null;
}
```

### Step 3. `validation/chores.js`

- In `parseCreateChoreBody`, compute `const dueOn = checkDueOn(input.dueOn, today)` before `collect`, keep the key order of the `collect` object, and call `checkRecurrence(input.recurrence, { start: dueOn.value ?? today, today })`. An invalid `dueOn` reports its own error; the rule is then checked from today.
- `checkRecurrence`: the `fixed` branch calls `checkFixedRule`; remove the TODO. Only `type`, `rule` and the computed `since` are kept (R7).

```js
const RULE_ERROR =
  "Give a repeat rule: FREQ=DAILY, WEEKLY, MONTHLY or YEARLY, with INTERVAL, BYDAY, BYMONTHDAY, BYMONTH or BYSETPOS";

// Shape first (SEC-9): rrule only ever parses an allowed rule. `since` is the first rule day from `start`.
function checkFixedRule(rule, start, today) {
  if (!isAllowedRule(rule)) {
    return { error: RULE_ERROR };
  }
  const since = firstOccurrenceDay(rule, start, addDays(today, MAX_DAYS_AHEAD));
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
- Library: `isAllowedRule(rule)` → boolean; `firstOccurrenceDay(rule, fromDay, toDay)` → day key or `null`.
- New dependencies: none.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `rrule-validation.test.js` | accepted: `FREQ=WEEKLY;BYDAY=MO`, `FREQ=MONTHLY;BYDAY=-1FR`, `FREQ=MONTHLY;BYMONTHDAY=-1`, `FREQ=MONTHLY;BYDAY=SA;BYSETPOS=1`, `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29`, `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO` | R2, R3 | new |
| T2 | `rrule-validation.test.js` | refused: `FREQ=HOURLY`, `FREQ=WEEKLY;COUNT=3`, `freq=weekly`, `RRULE:FREQ=WEEKLY`, `FREQ=WEEKLY;FREQ=DAILY`, `INTERVAL=2` (no FREQ), `FREQ=DAILY;INTERVAL=0`, `FREQ=WEEKLY;BYDAY=1MO`, `FREQ=YEARLY;BYMONTH=13`, `FREQ=MONTHLY;BYSETPOS=1`, a 201-character rule, a non-string | R2, R3 | new |
| T3 | `chores-validation.test.js` | with today 2026-12-06: `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO` and `dueOn` 2026-12-09 → `since` `2026-12-14`; `FREQ=WEEKLY` without `dueOn` → `since` today; `{ type, rule: "FREQ=DAILY", since: "2020-01-01", x: 1 }` → exactly `{ type, rule, since: today }`; `FREQ=HOURLY` → `fields` only `recurrence` (replaces the placeholder test) | R1, R4, R7, R2 | modified |
| T4 | `chores-validation.test.js` | today 2026-12-06: Feb 29 rule → `since` `2028-02-29`; Feb 30 → 400 `recurrence`; Feb 29 with `dueOn` 2028-03-01 → 400 `recurrence` | R6 | new |
| T5 | `recurrence.test.js` | `{ rule: "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO", since: "2026-12-14" }` after 2026-12-14, 2026-12-20 and 2026-12-27 (Bucharest) → local midnight 2026-12-28 | R5 | new |
| T6 | `chores-write.test.js` | POST `FREQ=WEEKLY;BYDAY=MO` (NOW 2026-12-05, a Saturday) with a client `since` → 201, response and stored doc `recurrence` = `{ type, rule, since: "2026-12-07" }`, `nextDueAt` local midnight of 2026-12-07, `due` `upcoming` | R1, R4, R7 | new |
| — | `recurrence.test.js` (Monday rule), `catalog-build.test.js`, `seed-*.test.js` | rules without `since` behave as before | R5 | existing |

Commands: `npm --prefix api test` and `npm --prefix api run lint` (the web is untouched; run the full `test` and `lint` from `AGENTS.md` once at the end). `grep -rn "TD-chores-write-api-1" api/src` → no match.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none; removes TD-chores-write-api-1 | — | — |

## Size

- Production code: about 90 changed lines in 4 files (`rrule.js` ~45, `recurrence.js` ~20, `chores.js` ~20, `build.js` ~3); new runtime dependencies: none
- Increment budget: fits

## Risks

- Validation and the transaction read "today" at different instants: `since` comes from validation, so a request across midnight can give a due day of yesterday (shown overdue). Rare and harmless; the transaction's zone is still used for `startOfDay`.
- `rrule` `after()` from `since` iterates every occurrence since then: cost grows with the chore's age and a sparse rule (Feb 29 with `FREQ=DAILY`) could be slow. Acceptable for tens of chores per household; revisit in `completions-api` if needed.
- Completing a fixed chore before `since` leaves it due on `since` (the next day strictly after the completion day). Completion semantics belong to `completions-api`; noted there.
- `rrule.parseString` accepts more than the allow-list; it is only called on allowed rules (catalog rules are trusted data).

## Changes since the previous version

—
