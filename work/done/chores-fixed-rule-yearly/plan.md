---
task: chores-fixed-rule-yearly
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Yearly fixed rules in the chore form

## Summary

`fixedRule.js` learns one yearly shape: `FREQ=YEARLY[;INTERVAL=2];BYMONTH=m;BYMONTHDAY=d`, with d up to the month's length in a common year (February 28). The fixed-mode toggle gets Yearly, which shows a new `ChoreYearlyFields.vue` (month, day, interval 1–2). Chore rows show the shape as text. Web only, no new dependency, no API change.

## Context

- `web/src/fixedRule.js`: strict parse (anything else → `null` → read-only), canonical `buildRule`, `defaultFixed(today)`, `weekdayNames`, `fixedRuleText`. Today `BYMONTH` lands in `rest`, so every rule with it is refused; `FREQ=YEARLY` reaches the final `null`.
- `web/src/choreForm.js`: `toForm` lays the parse result over `defaultFixed(today)` and splits `interval` into `weekInterval` / `monthInterval`; `checkFixed` checks only the shown mode (VUE-7); `fixedOf` picks the interval; `choreChanges` compares canonical rules, so R6 holds once parse and build know the shape; `apiFieldErrors` maps `recurrence` → `fixedRule` for any unlocked fixed form (R9 holds unchanged).
- `ChoreRepeatFields.vue` (134 lines): mode toggle Weekly / Monthly, weekly fields, `ChoreMonthlyFields` in `v-else`, then the `chore-fixed-error` line. `ChoreFormDialog.vue` (198 lines) binds every fixed model.
- API: `rrule.js` accepts `FREQ=YEARLY`, `BYMONTH` 1–12, `BYMONTHDAY`; `recurrence.js` searches 731 days (`SEARCH_DAYS`), enough for every 2 years without 29 February (TD-completions-api-1 not reachable from the form). Unchanged.
- `Intl.DateTimeFormat(locale, { day: "numeric", month: "long" })` gives en "March 15", ro "15 martie" (checked with node); `{ month: "long" }` gives "March" / "martie".

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/fixedRule.js` | modify | yearly parse, build, defaults, text; `MAX_YEAR_INTERVAL`, `daysInMonth`, `monthNames` |
| 2 | `web/src/choreForm.js` | modify | `yearInterval` in the form, `checkYearly`, `fixedOf` per mode, two error keys |
| 3 | `web/src/components/ChoreYearlyFields.vue` | create | month, day and interval selects; day clamp on month change |
| 4 | `web/src/components/ChoreRepeatFields.vue` | modify | Yearly toggle button; render `ChoreYearlyFields`; three models passed through |
| 5 | `web/src/components/ChoreFormDialog.vue` | modify | three more `v-model`s |
| 6 | `web/src/i18n/locales/rooms/en.json`, `ro.json` | modify | row text, labels, errors |

## Steps

### Step 1. `fixedRule.js`: helpers and parse

- `export const MAX_YEAR_INTERVAL = 2;`
- `export const daysInMonth = (month) => new Date(Date.UTC(2023, month, 0)).getUTCDate();` — 2023 is a common year, so February gives 28 (R3, R7: no 29 February).
- In `parseFixedRule`, destructure `BYMONTH` next to `BYDAY` and `BYMONTHDAY` (it leaves `rest`). The weekly and monthly branches add `BYMONTH === undefined`, so `FREQ=MONTHLY;BYMONTH=1;BYMONTHDAY=1` stays refused. Last line: `FREQ === "MONTHLY"` → `parseMonthly`, `FREQ === "YEARLY"` → `parseYearly`, else `null`.

```js
const MONTH = /^([1-9]|1[0-2])$/;
const POSITIVE_DAY = /^([1-9]|[12]\d|3[01])$/; // no -1, no lists (R7)
// The yearly shape: one day of one month, every 1 or 2 years (R7 for the rest).
function parseYearly(interval, BYDAY, BYMONTH, BYMONTHDAY) {
  if (BYDAY !== undefined || interval > MAX_YEAR_INTERVAL
    || !MONTH.test(BYMONTH ?? "") || !POSITIVE_DAY.test(BYMONTHDAY ?? "")) {
    return null;
  }
  const yearMonth = Number(BYMONTH);
  const yearDay = Number(BYMONTHDAY);
  return yearDay <= daysInMonth(yearMonth)
    ? { mode: "yearly", interval, yearMonth, yearDay }
    : null;
}
```

- The `INTERVAL` regex (1–12) and the duplicate-part check stay; `INTERVAL=3` is refused by `MAX_YEAR_INTERVAL`.

### Step 2. `fixedRule.js`: build and defaults

- `buildRule` takes `yearMonth`, `yearDay` too; before the monthly branch: `if (mode === "yearly") return \`FREQ=YEARLY${every};BYMONTH=${yearMonth};BYMONTHDAY=${yearDay}\`;` Canonical order FREQ, INTERVAL (only 2), BYMONTH, BYMONTHDAY (R2, R6).
- `defaultFixed(today)` adds `yearMonth: date.getUTCMonth() + 1` and `yearDay: Math.min(day, daysInMonth(yearMonth))`, so 2028-02-29 gives 28 February (R5).
- Update the header comment (the yearly shape; R7 for the rest).

### Step 3. `fixedRule.js`: names and text

- `export function monthNames(locale)`: `[{ value: 1..12, title }]`, title from `Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" })` of `Date.UTC(2023, value - 1, 1)`.
- `fixedRuleText`: `fixed.mode === "yearly"` → `yearlyText(fixed, locale, t)`:

```js
// "Every 2 years on March 15", "La 2 ani, pe 15 martie": day and month in the locale's order.
function yearlyText({ interval: n, yearMonth, yearDay }, locale, t) {
  const date = new Intl.DateTimeFormat(locale, {
    day: "numeric", month: "long", timeZone: "UTC",
  }).format(new Date(Date.UTC(2023, yearMonth - 1, yearDay)));
  return t("rooms.chore.fixedYearly", { n, date }, n);
}
```

### Step 4. `choreForm.js`

- `toForm`: add `yearInterval: mode === "yearly" ? interval : 1`; `yearMonth` and `yearDay` come through `...fields`.
- `ERROR`: add `yearDay`, `yearInterval`. Import `MAX_YEAR_INTERVAL`, `daysInMonth`.
- `fixedOf`: `interval: { weekly: form.weekInterval, monthly: form.monthInterval, yearly: form.yearInterval }[form.fixedMode]`.
- `checkFixed`: `if (form.fixedMode === "yearly") return checkYearly(form);` before the monthly branch.

```js
// The yearly fields' errors: a day that exists in the picked month, every 1 or 2 years.
function checkYearly(form) {
  const errors = {};
  const month = Number(form.yearMonth);
  if (!inRange(form.yearMonth ?? "", 1, 12)
    || !inRange(form.yearDay ?? "", 1, daysInMonth(month))) {
    errors.yearDay = ERROR.yearDay;
  }
  if (!inRange(form.yearInterval ?? "", 1, MAX_YEAR_INTERVAL)) {
    errors.yearInterval = ERROR.yearInterval;
  }
  return errors;
}
```

- `apiFieldErrors` unchanged: `fixedRule` shows under the yearly fields too (R9).

### Step 5. `ChoreYearlyFields.vue` (new, about 60 lines)

- Models `yearMonth`, `yearDay`, `yearInterval`; prop `errors`. Header comment: the Yearly part of the fixed fields.
- `months = computed(() => monthNames(locale.value))`; `days = computed(() => Array.from({ length: daysInMonth(yearMonth.value) }, (_, i) => i + 1))` (R3); `intervals = [1, 2]` (from `MAX_YEAR_INTERVAL`).
- R4: `watch(yearMonth, (month) => { yearDay.value = Math.min(yearDay.value, daysInMonth(month)); });` — a no-op when the day exists, so a reopened dialog keeps its values.
- Template: `chore-year-month` (label `form.yearMonth`), `chore-year-day` (label `form.yearDay`, error `yearDay`), `chore-year-interval` (label `form.yearInterval`, error `yearInterval`). `v-select`s only, as in `ChoreMonthlyFields.vue` (VUE-6: Vuetify's field height is above 44 px).

### Step 6. `ChoreRepeatFields.vue` and `ChoreFormDialog.vue`

- `ChoreRepeatFields.vue`: header comment "(weekly, monthly or yearly)"; models `yearMonth`, `yearDay`, `yearInterval`; a third `v-btn` `value="yearly"`, `min-height="44"`, `data-testid="chore-fixed-yearly"`, label `form.fixedYearly` (R1). `ChoreMonthlyFields` becomes `v-else-if="fixedMode === 'monthly'"`, then `<ChoreYearlyFields v-else …>` with three models and `:errors`. The `chore-fixed-error` line stays last (R9). About 150 lines.
- `ChoreFormDialog.vue`: `v-model:year-month`, `v-model:year-day`, `v-model:year-interval` (201 lines).

### Step 7. Locales (`rooms/en.json`, `rooms/ro.json`)

- `rooms.chore.fixedYearly`: en `Every year on {date} | Every {n} years on {date}`; ro `Anual, pe {date} | La {n} ani, pe {date}` (R8).
- `rooms.chore.form.fixedYearly`: Yearly / Anual. `form.yearMonth`: Month / Luna. `form.yearDay`: Day / Ziua. `form.yearInterval`: Every how many years / La câți ani.
- `form.error.yearDay`: Pick a day that exists in that month. / Alege o zi care există în luna aleasă. `form.error.yearInterval`: Pick every 1 or 2 years. / Alege la 1 sau 2 ani.

## Interfaces and data

- UI: "On fixed days" → Weekly / Monthly / Yearly; Yearly → Month, Day (1 to the month's length, February 28), Every how many years (1, 2).
- Library: new parse result `{ mode: "yearly", interval, yearMonth, yearDay }`; `buildRule` takes it; new exports `MAX_YEAR_INTERVAL`, `daysInMonth`, `monthNames`; `defaultFixed` adds `yearMonth`, `yearDay`.
- Rule sent: `FREQ=YEARLY[;INTERVAL=2];BYMONTH=<1-12>;BYMONTHDAY=<1-length>`. No API, data model or configuration change; no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/fixedRule.spec.js` | parse + build: `FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15` round trip; `BYMONTHDAY=15;BYMONTH=3;INTERVAL=1` → `FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=15` | R2, R6 | new |
| T2 | same | refused: `BYMONTH=2;BYMONTHDAY=29`, `BYMONTH=4;BYMONTHDAY=31`, no `BYMONTH`, `BYMONTH=3,6`, `BYMONTHDAY=1,15`, `BYMONTHDAY=-1`, `BYMONTH=3;BYDAY=-1SU`, `INTERVAL=3`, `BYSETPOS=1`, `FREQ=WEEKLY;BYMONTH=1;BYDAY=MO`; `FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=14` leaves the list | R7 | existing, updated |
| T3 | same | text: `INTERVAL=2;BYMONTH=3;BYMONTHDAY=15` en "Every 2 years on March 15", ro "La 2 ani, pe 15 martie"; `BYMONTH=12;BYMONTHDAY=1` en "Every year on December 1" | R8 | existing, extended |
| T4 | same | `defaultFixed`: 2026-12-15 → month 12, day 15; 2028-02-29 → month 2, day 28; existing `toEqual` results get `yearMonth`, `yearDay`; `daysInMonth(4)` 30, `(2)` 28 | R3, R5 | existing, extended |
| T5 | `web/src/__tests__/choreForm.spec.js` | `checkForm` yearly: 31 April → `yearDay`; interval 3 → `yearInterval`; 15 March every 2 → none; mode weekly with a bad `yearDay` → not checked | R3, R9 | existing, extended |
| T6 | `web/src/views/__tests__/RoomView.spec.js` | add, today 2026-12-07: Yearly hides `chore-week-interval` and `chore-weekday-MO`, shows month 12, day 7, interval 1; pick March, 15, 2 → POST rule `FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15` | R1, R2, R5 | new |
| T7 | same | add: Yearly, month 4 → 30 day items; month 1, day 31, then month 2 → day 28, 28 items | R3, R4 | new |
| T8 | same | edit `FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=15`: Yearly selected, March, 15, 1; only the title changed → PATCH `{ title }` | R6 | new |
| T9 | same | add: Yearly, POST answered 400 `{ fields: { recurrence } }` → `chore-fixed-error` shows the `fixedRule` text, dialog open | R9 | new |

- T6–T9 use the existing `selectById(wrapper, "year-month")` etc.; `fixedSelect` tests unchanged (Weekly and Monthly keep their order). R7 in the UI is covered by the existing locked-rule test plus T2.
- Run again: `web/src/components/__tests__/ChoreRow.spec.js`, `web/src/i18n/__tests__/locales.spec.js` (same keys in both languages).

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint` (no output); `npm --prefix web run build`. Manual check (no test): at 360 px the three-button mode toggle fits or wraps without overflow (VUE-6).

## Placeholders and tech debt

None.

## Size

- Production code (insertions + deletions, locales included): `fixedRule.js` ~55, `choreForm.js` ~30, `ChoreYearlyFields.vue` ~60 new, `ChoreRepeatFields.vue` ~20, dialog ~3, locales ~20 → about 190 lines in 7 files; new runtime dependencies: none
- Increment budget: fits

## Risks

- English row text reads "Every 2 years on March 15", not the scope's "15 March": the scope asks for `Intl` in the UI locale (`en`), which puts the month first; Romanian reads "15 martie" as written.
- `ChoreFormDialog.vue` reaches 201 lines (VUE-1 says about 200): accepted; a later task that adds fixed models should group them into one object model.
- The R4 watch also runs when a reopened dialog loads another chore; `Math.min` keeps a valid day, so stored values are never changed.
- D219 (fixed-rule shapes) is extended again; task-doc-updates records the yearly shape.
