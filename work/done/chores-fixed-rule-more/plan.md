---
task: chores-fixed-rule-more
artifact: plan
version: 2               # +1 for every revision
scope_version: 2
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: More monthly fixed rules in the chore form

## Summary

`fixedRule.js` learns two more monthly shapes: the nth weekday of the month and `INTERVAL` 2–12 (both monthly kinds). The Monthly fields move into a new `ChoreMonthlyFields.vue` (kind toggle, day or ordinal + weekday, interval), nested in `ChoreRepeatFields.vue` where the month-day select is today. Chore rows show the new shapes as text. Web only, no new dependency, no API change.

## Context

- `web/src/fixedRule.js` (D219): strict parse (else `null` → read-only), canonical `buildRule`, `defaultFixed`, `weekdayNames`, `fixedRuleText`. Today parse refuses `INTERVAL` > 4 and any monthly `BYDAY`.
- `web/src/choreForm.js`: `toForm(chore, today)`, `checkFixed`, `fixedOf` → `buildRule`; `choreChanges` compares canonical rules (D220), so R5 holds once parse and build know the shapes; `apiFieldErrors` maps `recurrence` → `fixedRule` (R8 holds).
- `ChoreRepeatFields.vue` (140 lines): the fixed block, with the month-day select, its items and the day 29–31 hint (~25 lines) and the `chore-fixed-error` line. `ChoreFormDialog.vue` (194 lines) binds four fixed models. `ChoreRow.vue` calls `fixedRuleText`, unchanged.
- API (D69, D70, D76): `rrule.js` accepts ordinal `BYDAY` for MONTHLY and `INTERVAL` 1–99, counted from `since`. Unchanged.
- Scope deviation, decided by the user (2026-12-14): `ChoreMonthlyFields.vue` (monthly fields only) instead of `ChoreFixedFields.vue` (whole fixed block); both meet VUE-1, this one moves ~25 lines instead of ~90.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/fixedRule.js` | modify | monthly nth weekday and interval in parse, build, defaults, text; `ORDINALS`, `ordinalKey`, `MAX_MONTH_INTERVAL` |
| 2 | `web/src/choreForm.js` | modify | form fields `monthlyKind`, `monthInterval`, `ordinal`, `weekday`; `checkMonthly`; two error keys |
| 3 | `web/src/components/ChoreMonthlyFields.vue` | create | kind toggle, month-day select + hint (moved), ordinal and weekday selects, interval select |
| 4 | `web/src/components/ChoreRepeatFields.vue` | modify | render `ChoreMonthlyFields` instead of the month-day select; four more models passed through |
| 5 | `web/src/components/ChoreFormDialog.vue` | modify | four more `v-model`s on `ChoreRepeatFields` |
| 6 | `web/src/i18n/locales/rooms/en.json`, `ro.json` | modify | plural monthly text, new keys |

## Steps

### Step 1. `fixedRule.js`: parse

- Allow `INTERVAL` `^([1-9]|1[0-2])$`; the weekly branch adds `interval <= MAX_WEEK_INTERVAL` (4, moved here from `choreForm.js` and exported with `MAX_MONTH_INTERVAL = 12`), so `FREQ=WEEKLY;INTERVAL=5` stays refused. `BYMONTH`, `BYSETPOS` and every other part stay in `rest` → `null` (R6); `FREQ=YEARLY` keeps reaching the final `return null`.
- Each result holds only the fields of its shape, so `toForm` can lay it over the defaults; the weekly result drops `monthDay: null`, the monthly ones drop `weekdays: []`.
- Replace the monthly branch (JS-4: a helper `parseMonthly`):

```js
const ORDINAL_DAY = /^(-1|[1-4])(MO|TU|WE|TH|FR|SA|SU)$/; // no lists, no 5th (R6)
function parseMonthly(interval, BYDAY, BYMONTHDAY) {
  const nth = BYMONTHDAY === undefined ? ORDINAL_DAY.exec(BYDAY ?? "") : null;
  if (nth !== null) {
    return { mode: "monthly", monthlyKind: "weekday", interval,
      ordinal: Number(nth[1]), weekday: nth[2] };
  }
  return BYDAY === undefined && MONTH_DAY.test(BYMONTHDAY ?? "")
    ? { mode: "monthly", monthlyKind: "day", interval, monthDay: Number(BYMONTHDAY) }
    : null;
}
```

- `ORDINAL_NAMES = new Map([[1, "first"], [2, "second"], [3, "third"], [4, "fourth"], [-1, "last"]])`; `export const ORDINALS = [...ORDINAL_NAMES.keys()]`; `export const ordinalKey = (n) => \`rooms.chore.ordinal.${ORDINAL_NAMES.get(n)}\``.

### Step 2. `fixedRule.js`: build and defaults

Canonical order `FREQ`, `INTERVAL` (only above 1), then `BYDAY` or `BYMONTHDAY` (R2, R3, R5):

```js
export function buildRule({ mode, weekdays, interval, monthlyKind, monthDay, ordinal, weekday }) {
  const every = Number(interval) === 1 ? "" : `;INTERVAL=${interval}`;
  if (mode === "monthly") {
    const day = monthlyKind === "weekday" ? `BYDAY=${ordinal}${weekday}` : `BYMONTHDAY=${monthDay}`;
    return `FREQ=MONTHLY${every};${day}`;
  }
  return `FREQ=WEEKLY${every};BYDAY=${byWeek(weekdays).join(",")}`;
}
```

```js
// All fields from the household's today (R4); without today 2024-01-01: a Monday, day 1.
export function defaultFixed(today) {
  const date = new Date(`${today || "2024-01-01"}T00:00:00Z`);
  const weekday = WEEKDAYS[(date.getUTCDay() + 6) % 7]; // getUTCDay: 0 is Sunday
  const day = date.getUTCDate();
  return { mode: "weekly", weekdays: [weekday], interval: 1, monthlyKind: "day",
    monthDay: day, ordinal: day >= 29 ? -1 : Math.ceil(day / 7), weekday };
}
```

Update the header comment (shapes edited, R6 for the rest).

### Step 3. `fixedRule.js`: text

`fixedRuleText`: the monthly branch calls a helper `monthlyText(fixed, locale, t)`, plural by `n = fixed.interval` (as `fixedWeekly`): kind `weekday` → `t("rooms.chore.fixedMonthlyWeekday", { n, ordinal: t(ordinalKey(ordinal)), weekday }, n)` with the long weekday name from `weekdayNames(locale)`; day `-1` → `fixedMonthlyLast` `{ n }`; else `fixedMonthly` `{ n, day }` (R7).

### Step 4. `choreForm.js`

- `toForm`: `const { mode, interval, ...fields } = { ...defaultFixed(today), ...parsed };` then `fixed = { fixedMode: mode, ...fields, weekInterval: mode === "weekly" ? interval : 1, monthInterval: mode === "monthly" ? interval : 1, fixedLocked }`. A weekly chore opened for edit now gets today's monthly fields, not `monthDay: null`.
- `fixedOf`: `{ ...form, mode: form.fixedMode, interval: form.fixedMode === "weekly" ? form.weekInterval : form.monthInterval }`.
- `ERROR`: add `monthInterval`, `monthWeekday`. Import `MAX_WEEK_INTERVAL`, `MAX_MONTH_INTERVAL`, `ORDINALS` from `fixedRule.js`.
- `checkFixed`: the monthly branch returns `checkMonthly(form)`; only shown fields are checked (VUE-7, R8):
  - `monthInterval` not `inRange(…, 1, MAX_MONTH_INTERVAL)` → `monthInterval`;
  - kind `weekday`: `ordinal` not in `ORDINALS` or `weekday` not in `WEEKDAYS` → `monthWeekday`;
  - kind `day`: today's `monthDay` check, unchanged.

### Step 5. `ChoreMonthlyFields.vue` (new, about 100 lines)

- Models: `monthlyKind`, `monthDay`, `ordinal`, `weekday`, `monthInterval`; prop `errors`. Header comment: the Monthly part of the fixed fields.
- Template, in this order (the first `VSelect` stays the month-day select in kind `day`, so the existing `fixedSelect` test helper keeps working):
  1. Kind toggle, same classes, `mandatory`, `min-height="44"` as the mode toggle (VUE-6); values `day`, `weekday`; labels `rooms.chore.form.monthlyKind.<kind>`; IDs `chore-monthly-<kind>` (R1).
  2. Kind `day`: the `chore-month-day` select with `monthDays` and `monthDayHint`, moved unchanged from `ChoreRepeatFields.vue` (R8 hint).
  3. Kind `weekday`: `chore-ordinal` (items `ORDINALS` → `{ value, title: t(ordinalKey(value)) }`, label `form.ordinal`) and `chore-month-weekday` (items `weekdayNames(locale)` → `{ value: code, title: long }`, label `form.monthWeekday`, error `monthWeekday`).
  4. `chore-month-interval`: items 1..`MAX_MONTH_INTERVAL`, label `form.monthInterval`, error `monthInterval` (R3).

### Step 6. `ChoreRepeatFields.vue` and `ChoreFormDialog.vue`

- `ChoreRepeatFields.vue`: replace the `v-else` month-day select with `<ChoreMonthlyFields v-else …>` passing five models and `:errors`; add the models `monthlyKind`, `monthInterval`, `ordinal`, `weekday`; delete `monthDays` and `monthDayHint`. The `chore-fixed-error` line stays after it, so a `fixedRule` 400 shows under the monthly fields (R8). About 125 lines.
- `ChoreFormDialog.vue`: add `v-model:monthly-kind`, `v-model:month-interval`, `v-model:ordinal`, `v-model:weekday` (198 lines).

### Step 7. Locales (`rooms/en.json`, `rooms/ro.json`)

Under `rooms.chore`; the R7 strings are pinned, labels may be reworded in review:

- `fixedMonthly`: en `Monthly on day {day} | Every {n} months on day {day}`, ro `Lunar, în ziua {day} | La {n} luni, în ziua {day}`; `fixedMonthlyLast` alike (`on the last day` / `în ultima zi`).
- New `fixedMonthlyWeekday`: en `Monthly on the {ordinal} {weekday} | Every {n} months on the {ordinal} {weekday}`, ro `Lunar, în {ordinal} {weekday} | La {n} luni, în {ordinal} {weekday}`.
- New `ordinal.first|second|third|fourth|last`: first, second, third, fourth, last / prima, a doua, a treia, a patra, ultima (weekdays are feminine).
- `form.monthlyKind.day|weekday`: On day N, On the nth weekday / În ziua N, Într-o zi a săptămânii.
- Labels `form.monthInterval`, `form.ordinal`, `form.monthWeekday`: Every how many months, Which one, Day of the week / La câte luni, A câta, Ziua săptămânii.
- Errors `form.error.monthInterval`, `form.error.monthWeekday`: Pick every 1 to 12 months. / Pick which weekday of the month. — ro: Alege la 1 până la 12 luni. / Alege a câta zi a săptămânii din lună.
- `form.fixedWeekly` and `form.fixedMonthly` (the mode labels) stay.

## Interfaces and data

- UI: "On fixed days" → Weekly / Monthly; Monthly → "On day N" / "On the nth weekday", then "Every how many months".
- Library: `parseFixedRule` returns only its shape's fields (table below); `buildRule` takes them; new exports `ORDINALS`, `ordinalKey`, `MAX_WEEK_INTERVAL`, `MAX_MONTH_INTERVAL`.

| Shape | Parse result |
| --- | --- |
| weekly | `{ mode: "weekly", weekdays, interval }` (1–4) |
| monthly, day | `{ mode: "monthly", monthlyKind: "day", interval, monthDay }` (1–12) |
| monthly, nth weekday | `{ mode: "monthly", monthlyKind: "weekday", interval, ordinal, weekday }` (1–12) |

- Rules sent: `FREQ=MONTHLY[;INTERVAL=n];BYDAY=<1-4|-1><WD>`, `FREQ=MONTHLY[;INTERVAL=n];BYMONTHDAY=<d>`. No API, data model or configuration change; no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/fixedRule.spec.js` | parse + build round trip: `BYDAY=2TU`, `BYDAY=-1FR`, `INTERVAL=3;BYMONTHDAY=1`, `BYDAY=2TU;INTERVAL=3` → `FREQ=MONTHLY;INTERVAL=3;BYDAY=2TU`, `INTERVAL=1` dropped; existing `toEqual` results updated (no `monthDay: null`, no `weekdays: []`) | R2, R3, R5 | existing, updated |
| T2 | same | refused: `BYDAY=FR,1FR`, `BYDAY=FR`, `BYDAY=5FR`, `BYDAY=2TU;BYMONTHDAY=1`, `INTERVAL=13`, `FREQ=WEEKLY;INTERVAL=5;BYDAY=MO`, `BYSETPOS`, `BYMONTH`, `FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=14` | R6 | existing, updated (`1FR` and monthly interval 2 leave the list) |
| T3 | same | text en and ro: `INTERVAL=3;BYDAY=2TU` ("Every 3 months on the second Tuesday", "La 3 luni, în a doua marți"), `BYDAY=-1FR`, day 1 every 2 months | R7 | existing, extended |
| T4 | same | `defaultFixed`: 2026-12-14 → ordinal 2, `MO`; 2026-12-29 → ordinal -1; no today → 1, `MO` | R4 | new |
| T5 | `web/src/__tests__/choreForm.spec.js` | `checkForm`: month interval 13 → `monthInterval`; ordinal 5 → `monthWeekday`; a valid nth-weekday form → no error; in kind `day` a bad ordinal is not checked | R3, R8 | existing, extended |
| T6 | `web/src/views/__tests__/RoomView.spec.js` | add, today 2026-12-07: Monthly → On the nth weekday hides `chore-month-day`, shows 1st Monday; pick 2nd, Tuesday, every 3 → POST rule `FREQ=MONTHLY;INTERVAL=3;BYDAY=2TU` | R1, R2, R3, R4 | new |
| T7 | same | add: nth weekday, POST answered 400 `{ fields: { recurrence } }` → `chore-fixed-error` shows the `fixedRule` text | R8 | new |
| T8 | same | edit a chore with `FREQ=MONTHLY;BYDAY=2TU;INTERVAL=3`: nth weekday selected, 2nd Tuesday, every 3; only the title changed → PATCH `{ title }` | R5 | new |

- A helper `selectById(wrapper, name)` finds the `VSelect` with `data-testid="chore-<name>"` for T6–T8; the existing `fixedSelect` tests stay unchanged. The locked-rule test (`FR,1FR`) stays as the R6 check in the UI.
- Run again: `web/src/components/__tests__/ChoreRow.spec.js` (existing texts), `web/src/i18n/__tests__/locales.spec.js` (same keys in both languages).

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint` (no output); `npm --prefix web run build`. Manual check (no test): at 360 px the kind toggle fits or wraps without overflow (VUE-6).

## Placeholders and tech debt

None. Yearly rules stay read-only and kept (R6) until `chores-fixed-rule-yearly`.

## Size

- Production code (insertions + deletions, as `git diff --stat main...` measures, locales included; the ~25 moved lines count twice): `fixedRule.js` ~90, `choreForm.js` ~40, `ChoreMonthlyFields.vue` ~100 new, `ChoreRepeatFields.vue` ~40, dialog ~4, locales ~45 → about 320–350 lines in 6 files; new runtime dependencies: none
- Increment budget: over ~300 by up to about 50; the overrun was accepted by the user on 2026-12-14

## Risks

- Monthly `INTERVAL` with day 29–31 can give a rule with no day in 730 days (for example every 12 months on day 31 from a 30-day month): the API answers 400 and `fixedRule` shows (R8). Expected, not a bug.
- `fixedSelect` relies on the month-day select being the first `VSelect` in kind `day`: keep the order of Step 5.
- Prop drilling dialog → `ChoreRepeatFields` → `ChoreMonthlyFields` (four more models): accepted to keep the diff small.
- Lowercase ordinals in the select ("second", "a doua"): kept, next to the "Which one" label.
- D219 (two shapes) is extended; task-doc-updates records the change.

## Changes since the previous version

- Scope v2: Yearly removed (parse, build, defaults, text, fields, keys, T8, T9); requirements renumbered R1–R8.
- C1: size re-estimated as insertions + deletions with moved lines; the whole-block move to `ChoreFixedFields.vue` replaced by the smaller `ChoreMonthlyFields.vue` (user, 2026-12-14); field renames (`interval` → `weekInterval` in the parse result) and mode-label key renames dropped; the remaining overrun accepted by the user (2026-12-14).
- Suggestions: day 29–31 interval risk named; moved-line counting stated; Romanian kind label reworded to "Într-o zi a săptămânii"; the yearly R6 watch is gone.
