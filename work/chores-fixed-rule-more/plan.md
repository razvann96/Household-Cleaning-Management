---
task: chores-fixed-rule-more
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: More fixed repeat rules in the chore form

## Summary

`fixedRule.js` learns three more shapes: monthly on the nth weekday, monthly with `INTERVAL` 2–12 (both monthly kinds) and yearly on one month and day. The form gets the matching fields; the fixed fields move from `ChoreRepeatFields.vue` into a new `ChoreFixedFields.vue` (VUE-1). Chore rows show the new shapes as text. Web only, no new dependency.

## Context

- `web/src/fixedRule.js` (D219): strict parse (else `null` → read-only), canonical build, `defaultFixed`, `weekdayNames`, `fixedRuleText`; parse returns `{ mode, weekdays, interval, monthDay }`.
- `web/src/choreForm.js`: `toForm`, `checkFixed`, `recurrenceOf` → `buildRule`; `choreChanges` compares canonical rules (D220), so R7 holds once parse and build know the shape; `apiFieldErrors` maps `recurrence` → `fixedRule` (R10 holds).
- `ChoreRepeatFields.vue` (140 lines) holds the fixed block (~90 lines); `ChoreFormDialog.vue` (194 lines) binds its models. `ChoreRow.vue` uses `fixedRuleText`, unchanged.
- API (D69, D70, D76): `rrule.js` accepts ordinal `BYDAY` for MONTHLY, `BYMONTH`, `INTERVAL` 1–99; `INTERVAL` counts months from `since`. No API change. 29 February stays out (TD-completions-api-1).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/fixedRule.js` | modify | new shapes in parse, build, defaults and text; `ORDINALS`, `ordinalKey`, `MAX_WEEK_INTERVAL`, `MAX_MONTH_INTERVAL`, `maxYearDay`, `monthNames` |
| 2 | `web/src/choreForm.js` | modify | new form fields, their checks, three error keys |
| 3 | `web/src/components/ChoreFixedFields.vue` | create | mode and monthly-kind toggles, weekly / monthly / yearly fields, hint, errors, R6 |
| 4 | `web/src/components/ChoreRepeatFields.vue` | modify | drop the fixed block and its four models |
| 5 | `web/src/components/ChoreFormDialog.vue` | modify | render `ChoreFixedFields` after `ChoreRepeatFields` |
| 6 | `web/src/i18n/locales/rooms/en.json` | modify | new and changed keys |
| 7 | `web/src/i18n/locales/rooms/ro.json` | modify | the same keys in Romanian |

## Steps

### Step 1. `fixedRule.js`: shapes and field names

Parse returns only the fields of its shape, named as the form fields (except `mode`), so `toForm` can lay it over the defaults:

| Shape | Parse result |
| --- | --- |
| weekly | `{ mode: "weekly", weekdays, weekInterval }` (interval 1–4, no `BYMONTH`/`BYMONTHDAY`) |
| monthly, day | `{ mode: "monthly", monthlyKind: "day", monthInterval, monthDay }` |
| monthly, nth weekday | `{ mode: "monthly", monthlyKind: "weekday", monthInterval, ordinal, weekday }` |
| yearly | `{ mode: "yearly", yearMonth, yearDay }` |

- Destructure `FREQ, INTERVAL = "1", BYDAY, BYMONTHDAY, BYMONTH, ...rest`; refuse `rest` or an `INTERVAL` outside `^([1-9]|1[0-2])$`; then dispatch on `FREQ` to `parseWeekly`, `parseMonthly`, `parseYearly` (JS-4). Anything else stays `null` (R8): lists of ordinals, a bare `FR`, `5FR`, `BYSETPOS`, both `BYDAY` and `BYMONTHDAY`, yearly with `INTERVAL` > 1, several months, `-1` or a day past `maxYearDay`.
- Constants: `ORDINALS = [1, 2, 3, 4, -1]`; `MAX_WEEK_INTERVAL = 4` (moved from `choreForm.js`), `MAX_MONTH_INTERVAL = 12`; `MONTH_LENGTHS` with February 28; `maxYearDay = (month) => MONTH_LENGTHS[month - 1]`; `ordinalKey(n)` → `rooms.chore.ordinal.first|second|third|fourth|last` (a `Map`).

```js
const ORDINAL_DAY = /^(-1|[1-4])(MO|TU|WE|TH|FR|SA|SU)$/;
function parseMonthly({ interval, BYDAY, BYMONTHDAY, BYMONTH }) {
  // Exactly one of BYDAY and BYMONTHDAY, and no BYMONTH.
  if (BYMONTH !== undefined || (BYDAY === undefined) === (BYMONTHDAY === undefined)) {
    return null;
  }
  const nth = ORDINAL_DAY.exec(BYDAY ?? "");
  if (nth !== null) {
    return { mode: "monthly", monthlyKind: "weekday", monthInterval: interval,
      ordinal: Number(nth[1]), weekday: nth[2] };
  }
  return MONTH_DAY.test(BYMONTHDAY ?? "")
    ? { mode: "monthly", monthlyKind: "day", monthInterval: interval, monthDay: Number(BYMONTHDAY) }
    : null;
}
function parseYearly({ interval, BYDAY, BYMONTHDAY, BYMONTH }) {
  if (interval !== 1 || BYDAY !== undefined || !/^([1-9]|1[0-2])$/.test(BYMONTH ?? "")
    || !/^[1-9]\d?$/.test(BYMONTHDAY ?? "")) {
    return null;
  }
  const [yearMonth, yearDay] = [Number(BYMONTH), Number(BYMONTHDAY)];
  return yearDay <= maxYearDay(yearMonth) ? { mode: "yearly", yearMonth, yearDay } : null;
}
```

### Step 2. `fixedRule.js`: build and defaults

Canonical order: `FREQ`, `INTERVAL` (only above 1), then `BYDAY` / `BYMONTHDAY`; yearly `FREQ`, `BYMONTH`, `BYMONTHDAY` (R2–R4, R7).

`buildRule(fixed)` switches on `mode`; a helper `every(interval)` gives `""` for 1, else `;INTERVAL=<n>`.

```js
// All fields from the household's today (R5); without today 2024-01-01, a Monday, day 1.
export function defaultFixed(today) {
  const date = new Date(`${today || "2024-01-01"}T00:00:00Z`);
  const weekday = WEEKDAYS[(date.getUTCDay() + 6) % 7]; // getUTCDay: 0 is Sunday
  const day = date.getUTCDate();
  const yearMonth = date.getUTCMonth() + 1;
  return { mode: "weekly", weekdays: [weekday], weekInterval: 1, monthlyKind: "day",
    monthInterval: 1, monthDay: day, ordinal: day >= 29 ? -1 : Math.ceil(day / 7), weekday,
    yearMonth, yearDay: Math.min(day, maxYearDay(yearMonth)) };
}
```

### Step 3. `fixedRule.js`: names and text

- `monthNames(locale)`: 12 strings from `Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" })` on `Date.UTC(2023, i, 1)`.
- `fixedRuleText`: weekly as today (`fixed.weekInterval`); yearly → `t("rooms.chore.fixedYearly", { day, month })`; monthly in a helper `monthlyText(fixed, locale, t)`: with `n = monthInterval` and plural `n`, the keys `fixedMonthly` `{ n, day }`, `fixedMonthlyLast` `{ n }`, `fixedMonthlyWeekday` `{ n, ordinal: t(ordinalKey(…)), weekday }` (weekday = the long name from `weekdayNames`).

### Step 4. `choreForm.js`

- `toForm`: `const { mode, ...fields } = { ...defaultFixed(today), ...parsed };` then `{ fixedMode: mode, ...fields, fixedLocked }`. A weekly chore opened for edit now also gets today's month day, ordinal and yearly fields if the user switches mode.
- `recurrenceOf`: `buildRule({ ...form, mode: form.fixedMode })`; drop `fixedOf`.
- `ERROR`: add `monthInterval`, `monthWeekday`, `yearDay`.
- `checkFixed` dispatches on `fixedMode` to `checkWeekly` (today's body, `MAX_WEEK_INTERVAL` imported), `checkMonthly`, `checkYearly`; only the shown fields are checked (VUE-7):
  - monthly: `monthInterval` not `inRange(…, 1, MAX_MONTH_INTERVAL)` → `monthInterval`; kind `weekday`: `ordinal` not in `ORDINALS` or `weekday` not in `WEEKDAYS` → `monthWeekday`; kind `day`: today's `monthDay` check;
  - yearly: `yearMonth` not `inRange(…, 1, 12)` or `yearDay` not `inRange(…, 1, maxYearDay(Number(yearMonth)))` → `yearDay`.

### Step 5. `ChoreFixedFields.vue` (new, about 190 lines)

- Models: `fixedMode`, `weekdays`, `weekInterval`, `monthlyKind`, `monthInterval`, `monthDay`, `ordinal`, `weekday`, `yearMonth`, `yearDay`; prop `errors`.
- Template, inside the current `<div class="mb-2">`:
  1. Mode toggle (`v-for` over `weekly`, `monthly`, `yearly`; labels `rooms.chore.form.fixedMode.<mode>`; test IDs `chore-fixed-<mode>`), same classes and `min-height="44"` as today (VUE-6).
  2. Weekly: the weekday toggle and `chore-week-interval` select, moved unchanged (items 1..`MAX_WEEK_INTERVAL`).
  3. Monthly: kind toggle (`day`, `weekday`; labels `rooms.chore.form.monthlyKind.<kind>`; IDs `chore-monthly-<kind>`); then either the `chore-month-day` select with its hint, moved unchanged, or `chore-ordinal` (items `ORDINALS` → `t(ordinalKey(n))`) and `chore-month-weekday` (long weekday names, error `monthWeekday`); then `chore-month-interval` (1..12, error `monthInterval`).
  4. Yearly: `chore-year-month` (`monthNames(locale)`, values 1–12) and `chore-year-day` (1..`maxYearDay(yearMonth)`, error `yearDay`) (R4).
  5. The `chore-fixed-error` line, moved unchanged (weekdays or `fixedRule`, R10).
- R6, in the script:

```js
// A shorter month moves a day it lacks to its last day (R6).
watch(yearMonth, (month) => {
  yearDay.value = Math.min(yearDay.value, maxYearDay(month));
});
```

### Step 6. `ChoreRepeatFields.vue` and `ChoreFormDialog.vue`

- `ChoreRepeatFields.vue`: delete the `repeat === 'fixed'` block, the four fixed models, `days`, `intervals`, `monthDays`, `monthDayHint` and the `weekdayNames` import; update the header comment.
- `ChoreFormDialog.vue`: import `ChoreFixedFields`; remove the four fixed v-models from `ChoreRepeatFields`; add `<ChoreFixedFields v-if="form.repeat === 'fixed' && !form.fixedLocked" …>` right after it with the ten v-models and `:errors="errors"` (about 204 lines).
- VUE-1 fallback: if `ChoreFixedFields.vue` passes about 200 lines, move its select item lists (ordinals, months, year days, month days) into a pure `fixedItems(locale, t)` in `fixedRule.js`.

### Step 7. Locales (`rooms/en.json`, `rooms/ro.json`)

Under `rooms.chore`; the R9 strings are pinned, the rest may be reworded in review:

- `fixedMonthly`, `fixedMonthlyLast` gain a plural form: en `… | Every {n} months on day {day}`, ro `… | La {n} luni, în ziua {day}` (last day alike).
- New `fixedMonthlyWeekday`: en `Monthly on the {ordinal} {weekday} | Every {n} months on the {ordinal} {weekday}`, ro `Lunar, în {ordinal} {weekday} | La {n} luni, în {ordinal} {weekday}`.
- New `fixedYearly`: en `Every year on {day} {month}`, ro `Anual, pe {day} {month}`.
- New `ordinal.first…last`: first, second, third, fourth, last / prima, a doua, a treia, a patra, ultima (weekdays are feminine).
- `form.fixedMode.weekly|monthly|yearly` replaces `form.fixedWeekly`, `form.fixedMonthly`: Weekly, Monthly, Yearly / Săptămânal, Lunar, Anual.
- `form.monthlyKind.day|weekday`: On day N, On the nth weekday / În ziua N, În a N-a zi a săptămânii.
- Labels `form.monthInterval`, `ordinal`, `monthWeekday`, `yearMonth`, `yearDay`: Every how many months, Which one, Day of the week, Month, Day / La câte luni, A câta, Ziua săptămânii, Luna, Ziua.
- Errors `form.error.monthInterval`, `monthWeekday`, `yearDay`: Pick every 1 to 12 months. / Pick which weekday of the month. / Pick a month and one of its days. — ro: Alege la 1 până la 12 luni. / Alege a câta zi a săptămânii din lună. / Alege o lună și o zi din ea.

## Interfaces and data

- UI: "On fixed days" → Weekly / Monthly / Yearly; Monthly → On day N / On the nth weekday, plus "Every how many months"; Yearly → month and day selects.
- Library: `parseFixedRule` result fields renamed (`interval` → `weekInterval`) and extended (table in Step 1); `buildRule` takes the same fields; new exports listed in Files #1.
- Rules sent: `FREQ=MONTHLY[;INTERVAL=n];BYDAY=<1-4|-1><WD>`, `FREQ=MONTHLY[;INTERVAL=n];BYMONTHDAY=<d>`, `FREQ=YEARLY;BYMONTH=<m>;BYMONTHDAY=<d>`. No API, data model or configuration change; no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/fixedRule.spec.js` | parse + build: `BYDAY=2TU`, `-1FR`, `INTERVAL=3;BYMONTHDAY=1`, `INTERVAL=1` dropped, `BYMONTHDAY=14;BYMONTH=12` → canonical yearly; the weekly/monthly `toEqual` results and `buildRule` calls updated to the new fields (`interval` → `weekInterval`, no `monthDay: null`) | R2, R3, R4, R7 | existing, updated |
| T2 | same | refused list: `BYDAY=FR,1FR`, `BYDAY=FR`, `BYDAY=5FR`, `INTERVAL=13`, both `BYDAY` and `BYMONTHDAY`, `BYMONTH` with MONTHLY, yearly `2/29`, `4/31`, `-1`, `INTERVAL=2`, `BYMONTH=1,7`, `BYSETPOS`, no `BYMONTH` | R8 | existing, updated (1FR and monthly interval 2 leave the list) |
| T3 | same | text en/ro: `INTERVAL=3;BYDAY=2TU`, `BYDAY=-1FR`, yearly 12/14, monthly day every 2 months | R9 | existing, extended |
| T4 | same | `defaultFixed`: 2026-12-14 → 2nd Monday, 12/14; 2026-12-29 → last; 2028-02-29 → yearDay 28 | R5 | new |
| T5 | `web/src/__tests__/choreForm.spec.js` | `checkForm`: month interval 13, ordinal 5, April 31 give their errors; valid monthly-weekday and yearly forms give none; hidden yearly fields not checked in weekly | R3, R4, R10 | existing, extended |
| T6 | same | `toForm` fills a yearly rule; `choreChanges`: reordered yearly → no `recurrence`, changed day → `recurrence` | R7 | existing, extended |
| T7 | `web/src/views/__tests__/RoomView.spec.js` | add, today 2026-12-07: Monthly → nth weekday hides `month-day`, shows 1st Monday; pick 2nd, Tuesday, every 3 → POST `FREQ=MONTHLY;INTERVAL=3;BYDAY=2TU` | R1, R2, R3, R5 | new |
| T8 | same | add: Yearly shows 7 December; January 31, then April → day 30; February offers no 29; POST `FREQ=YEARLY;BYMONTH=4;BYMONTHDAY=30` answered 400 `recurrence` → `chore-fixed-error` shows `fixedRule` | R4, R6, R10 | new |
| T9 | same | edit a chore with `FREQ=YEARLY;BYMONTHDAY=14;BYMONTH=12`: Yearly selected, fields 12/14; only the title changed → PATCH `{ title }` | R7 | new |

- `fixedSelect(wrapper)` in `RoomView.spec.js` becomes `fixedSelect(wrapper, name)`: the `VSelect` in `ChoreFixedFields` with `data-testid="chore-<name>"`; the existing fixed tests switch to it. The locked-rule test (`FR,1FR`) stays as the R8 check in the UI.
- `web/src/i18n/__tests__/locales.spec.js` (same keys in both languages) runs unchanged.

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint` (no output); `npm --prefix web run build`. Manual check (no test): at 360 px the mode and monthly-kind toggles fit or wrap without overflow (VUE-6).

## Placeholders and tech debt

None. 29 February stays out under TD-completions-api-1, as the scope says.

## Size

- Production code: about 290 new or changed lines in 7 files (`fixedRule.js` ~100, `choreForm.js` ~30, `ChoreFixedFields.vue` ~100 new, dialog ~10, locales ~50), plus ~90 lines moved verbatim from `ChoreRepeatFields.vue` into `ChoreFixedFields.vue`, not counted; new runtime dependencies: none
- Increment budget: fits, near the limit

## Risks

- The existing RoomView fixed tests find the first `VSelect` of `ChoreRepeatFields`: they break by design; the helper by test ID fixes them.
- `Intl` month names need full ICU: Node ships it and the weekday names already rely on it.
- Lowercase ordinals in the select ("second", "a doua"): kept, next to the "Which one" label.
- D219 (two shapes only) is extended by this task; task-doc-updates records the change.

## Changes since the previous version

Not applicable (version 1).
