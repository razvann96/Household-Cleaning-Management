---
task: chores-fixed-rule-form
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Fixed repeat rules in the chore form

## Summary

A new pure module `web/src/fixedRule.js` parses the two supported rule shapes (weekly weekdays every 1–4 weeks; one day of the month or the last day), builds their canonical RRULE text and formats them as Romanian or English text. `choreForm.js` carries the fixed fields in the form, checks them, sends them and diffs them against the stored rule in canonical form. `ChoreRepeatFields.vue` gets a third choice, "On fixed days", with its fields. `ChoreRow.vue` shows the rule's text. Any other fixed rule stays read-only, as today.

## Context

- `web/src/choreForm.js`: `toForm`, `checkForm`, `recurrenceOf`, `newChoreBody`, `choreChanges` (the stored defaults come from `toForm(chore)`), `apiFieldErrors`; today a fixed rule is never sent.
- `web/src/components/ChoreRepeatFields.vue`: the elastic / once toggle and the days field; a fixed chore shows the read-only paragraph `chore-fixed`.
- `web/src/components/ChoreFormDialog.vue` (190 lines) and `ChoreRow.vue` (189 lines) are near the 200-line limit (VUE-1): the logic goes to `fixedRule.js` and the UI to `ChoreRepeatFields.vue`.
- `api/src/validation/rrule.js`: the API's allow-list; both shapes pass it (BYDAY without an ordinal for WEEKLY, BYMONTHDAY ±1..31, INTERVAL 1–99). The API computes `since` (no change).
- `web/src/days.js`: day keys in the household's zone (D29); the dialog's `today` comes from `todayIn(chores.timezone)`.
- Tests that assert today's fixed behaviour: `ChoreRow.spec.js:72` ("On fixed days" for `FREQ=WEEKLY;BYDAY=MO`), `RoomView.spec.js:447` (read-only with `FREQ=WEEKLY;BYDAY=MO`), `choreForm.spec.js:100` ("never a fixed rule").
- `web/src/i18n/__tests__/locales.spec.js`: the same keys in `ro` and `en`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/fixedRule.js` | create | `WEEKDAYS`, `parseFixedRule`, `buildRule`, `defaultFixed`, `weekdayNames`, `fixedRuleText` (pure, JS-8) |
| 2 | `web/src/choreForm.js` | modify | fixed fields in the form, their checks, the POST body, the canonical diff, the R9 error |
| 3 | `web/src/components/ChoreRepeatFields.vue` | modify | third choice and the weekly / monthly fields, hint, errors |
| 4 | `web/src/components/ChoreFormDialog.vue` | modify | `today` before `toForm`, the new v-models, `errors` and `locked` props |
| 5 | `web/src/components/ChoreRow.vue` | modify | the rule's text, else "On fixed days" |
| 6 | `web/src/i18n/locales/rooms/ro.json` | modify | new keys (Romanian) |
| 7 | `web/src/i18n/locales/rooms/en.json` | modify | new keys (English) |
| 8 | `web/src/__tests__/fixedRule.spec.js` | create | T1, T2 |
| 9 | `web/src/__tests__/choreForm.spec.js` | modify | T3–T7 |
| 10 | `web/src/views/__tests__/RoomView.spec.js` | modify | T8–T11 |
| 11 | `web/src/components/__tests__/ChoreRow.spec.js` | modify | T12 |

## Steps

### Step 1. `fixedRule.js`

One strict parser serves the form and the row. Supported shapes only (R7): WEEKLY with plain weekdays, no duplicates, optional INTERVAL 1–4; MONTHLY with one BYMONTHDAY in 1..31 or -1 and no INTERVAL other than 1. Any other part (BYSETPOS, BYMONTH, an ordinal, YEARLY, DAILY…) gives `null`. The fields are `{ mode, weekdays, interval, monthDay }` (numbers for interval and day, -1 = last day).

```javascript
export const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]; // Monday first
const PART = /^([A-Z]+)=([A-Z0-9,-]+)$/;
const MONTH_DAY = /^(-1|[1-9]|[12]\d|3[01])$/;
const byWeek = (days) => WEEKDAYS.filter((day) => days.includes(day));

export function parseFixedRule(rule) {
  const parts = new Map();
  for (const part of String(rule ?? "").split(";")) {
    const match = PART.exec(part);
    if (match === null || parts.has(match[1])) return null;
    parts.set(match[1], match[2]);
  }
  const { FREQ, INTERVAL = "1", BYDAY, BYMONTHDAY, ...rest } = Object.fromEntries(parts);
  const interval = Number(INTERVAL);
  if (Object.keys(rest).length > 0 || !/^[1-4]$/.test(INTERVAL)) return null;
  const days = BYDAY?.split(",") ?? [];
  if (FREQ === "WEEKLY" && !BYMONTHDAY && days.length > 0 && days.every((d) => WEEKDAYS.includes(d))
      && new Set(days).size === days.length) {
    return { mode: "weekly", weekdays: byWeek(days), interval, monthDay: null };
  }
  if (FREQ === "MONTHLY" && !BYDAY && interval === 1 && MONTH_DAY.test(BYMONTHDAY ?? "")) {
    return { mode: "monthly", weekdays: [], interval: 1, monthDay: Number(BYMONTHDAY) };
  }
  return null;
}
```

`buildRule({ mode, weekdays, interval, monthDay })` gives the canonical text: `FREQ=MONTHLY;BYMONTHDAY=<day>`, or `FREQ=WEEKLY[;INTERVAL=<n>];BYDAY=<byWeek(weekdays)>` with no INTERVAL when it is 1 (R2, R3); the order FREQ, INTERVAL, BYDAY and Monday-first weekdays, whatever the click order.

`defaultFixed(today)`: `{ mode: "weekly", weekdays: [weekday of today], interval: 1, monthDay: day of month of today }`; the weekday from the day key in UTC (`getUTCDay()` of `${today}T00:00:00Z`, mapped Monday first, D29); without `today`: `["MO"]` and 1.

`weekdayNames(locale)`: `[{ code, short, long }]` Monday first, from the reference dates 2024-01-01…07 (2024-01-01 is a Monday) with `Intl.DateTimeFormat(locale, { weekday, timeZone: "UTC" })`.

`fixedRuleText(rule, locale, t)`: `null` when `parseFixedRule` is `null`; monthly: `t("rooms.chore.fixedMonthlyLast")` or `t("rooms.chore.fixedMonthly", { day })`; weekly: the long names joined by `Intl.ListFormat(locale, { type: "conjunction" })`, then `t("rooms.chore.fixedWeekly", { n: interval, days }, interval)` (two plural forms: 1, else n; n ≤ 4, so no Romanian "de").

### Step 2. `choreForm.js`

- `toForm(chore, today)`: new fields `fixedMode`, `weekdays`, `weekInterval`, `monthDay` from `parseFixedRule(chore?.recurrence?.rule) ?? defaultFixed(today)`, and `fixedLocked: chore?.recurrence?.type === "fixed" && parsed === null`. A new chore and an elastic or one-off chore switched to fixed start from the household's today (scope constraint).
- `ERROR`: add `weekdays`, `weekInterval`, `monthDay`, `fixedRule`.
- `checkForm`: only when `repeat === "fixed"` and not `fixedLocked`, and only the shown fields (as for `everyDays`): weekly → at least one weekday, all in `WEEKDAYS` (`errors.weekdays`), interval an integer 1–4 (`errors.weekInterval`); monthly → day an integer 1–31 or -1 (`errors.monthDay`) (R5, VUE-7).
- `recurrenceOf(form)`: `"fixed"` → `{ type: "fixed", rule: buildRule(fixedOf(form)) }`, where `fixedOf` maps the four form fields to the `fixedRule.js` shape.
- `choreChanges`: compare canonical forms on both sides, so a stored `BYDAY=TH,MO` or `INTERVAL=1` is not a change (R6); a locked rule is never sent (R7):

```javascript
const sameRecurrence = (a, b) =>
  a.type === b.type && a.everyDays === b.everyDays && a.rule === b.rule;

if (!form.fixedLocked) {
  const next = recurrenceOf(form);
  // toForm rebuilds a stored supported rule in canonical form (BYDAY order, no INTERVAL=1).
  if (!chore.recurrence || !sameRecurrence(next, recurrenceOf(toForm(chore)))) {
    changes.recurrence = next;
  }
}
```

- `apiFieldErrors`: `fields.recurrence` with `repeat === "fixed"` → `errors.fixedRule = ERROR.fixedRule` (R9); with `"elastic"` → `everyDays`, as today.

### Step 3. `ChoreRepeatFields.vue`

- Props: `locked` (was `fixed`) and `errors` (the dialog's error object, was `error`); new models `fixedMode`, `weekdays`, `weekInterval`, `monthDay`.
- `locked`: the read-only paragraph `chore-fixed`, as today, no toggle (R7).
- Repeat toggle: third button `value="fixed"`, `data-testid="chore-repeat-fixed"`. Classes `flex-wrap h-auto` (Vuetify utilities) on every toggle, so three labels and seven weekdays wrap at 360 px (VUE-6), without inline styles.
- Fixed fields (`v-if="repeat === 'fixed'"`):
  - mode toggle Weekly / Monthly (`chore-fixed-weekly`, `chore-fixed-monthly`, 44 px);
  - weekly: `v-btn-toggle multiple` of seven 44 px buttons with the short names and the long name as `aria-label` (`chore-weekday-MO`…), `aria-label` of the group from `form.weekdays`; a `v-select` "Every how many weeks" with items 1–4 (`chore-week-interval`, `errors.weekInterval`);
  - monthly: `v-select` "Day of the month" with items 1–31 and "Last day" (-1) (`chore-month-day`, `errors.monthDay`), `hint` + `persistent-hint` "Months without day {day} are skipped." when the day is 29–31 (R4);
  - one error line under the fields, `<p class="text-error text-body-2" role="alert" data-testid="chore-fixed-error">`, for `errors.weekdays ?? errors.fixedRule` (the toggle has no `error-messages`; R5, R9).
- Weekday names: `computed(() => weekdayNames(locale.value))`.

### Step 4. `ChoreFormDialog.vue`

In the opening watch, set `today` first, then `form.value = toForm(props.chore, today.value)`. Remove the `fixed` computed; pass `:locked="form.fixedLocked"`, `:errors="errors"` and `v-model:fixed-mode`, `v-model:weekdays`, `v-model:week-interval`, `v-model:month-day`. Net growth about 4 lines.

### Step 5. `ChoreRow.vue`

In `recurrence`: `fixed` → `fixedRuleText(rule.rule, locale.value, t) ?? t("rooms.chore.fixed")` (R8); remove the comment that points to this task. Closes TD-rooms-chores-views-3.

### Step 6. Locales (both files, same keys)

| Key | en | ro |
| --- | --- | --- |
| `rooms.chore.fixedWeekly` | `Every week on {days} \| Every {n} weeks on {days}` | `Săptămânal: {days} \| La {n} săptămâni: {days}` |
| `rooms.chore.fixedMonthly` | `Monthly on day {day}` | `Lunar, în ziua {day}` |
| `rooms.chore.fixedMonthlyLast` | `Monthly on the last day` | `Lunar, în ultima zi` |
| `…form.repeatFixed` | `On fixed days` | `În zile fixe` |
| `…form.fixedWeekly` / `fixedMonthly` | `Weekly` / `Monthly` | `Săptămânal` / `Lunar` |
| `…form.weekdays` | `Days of the week` | `Zilele săptămânii` |
| `…form.weekInterval` | `Every how many weeks` | `La câte săptămâni` |
| `…form.monthDay` / `lastDay` | `Day of the month` / `Last day` | `Ziua din lună` / `Ultima zi` |
| `…form.monthDayHint` | `Months without day {day} are skipped.` | `Lunile fără ziua {day} sunt sărite.` |
| `…form.error.weekdays` | `Pick at least one day of the week.` | `Alege cel puțin o zi a săptămânii.` |
| `…form.error.weekInterval` | `Pick every 1 to 4 weeks.` | `Alege la 1 până la 4 săptămâni.` |
| `…form.error.monthDay` | `Pick a day from 1 to 31 or the last day.` | `Alege o zi de la 1 la 31 sau ultima zi.` |
| `…form.error.fixedRule` | `These days cannot be scheduled. Pick other days.` | `Aceste zile nu pot fi programate. Alege alte zile.` |

## Interfaces and data

- UI: the Repeat toggle has After X days / Once / On fixed days; fixed mode shows Weekly (weekdays, every 1–4 weeks) or Monthly (day 1–31, last day).
- Request bodies: `recurrence: { type: "fixed", rule }` on POST and on PATCH when changed. No API, data model, configuration or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `fixedRule.spec.js` | `parseFixedRule` reads both shapes and `TH,MO` / `INTERVAL=1` canonically; `null` for `BYDAY=1FR`, BYSETPOS, YEARLY, INTERVAL=5, monthly INTERVAL=2, `BYMONTHDAY=1,15`, -2; `buildRule` gives `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH`, `FREQ=WEEKLY;BYDAY=MO`, `FREQ=MONTHLY;BYMONTHDAY=-1` | R2, R3, R7 | new |
| T2 | `fixedRule.spec.js` | `fixedRuleText` (i18n `global.t`): en "Every 2 weeks on Monday and Thursday", ro "La 2 săptămâni: luni și joi", interval 1, day 15, last day; `null` for another shape | R8 | new |
| T3 | `choreForm.spec.js` | `toForm(null, "2026-12-13")` seeds `SU` and day 13; a stored weekly rule fills the fields; `FREQ=MONTHLY;BYDAY=FR,1FR` gives `fixedLocked` | R1, R6, R7 | new |
| T4 | `choreForm.spec.js` | `checkForm` fixed: no weekday, interval 5, day 32 give their errors; the hidden mode's fields and a locked rule are not checked | R5 | new |
| T5 | `choreForm.spec.js` | `newChoreBody` fixed weekly Mon+Thu every 2 weeks and monthly last day | R2, R3 | new |
| T6 | `choreForm.spec.js` | `choreChanges`: title only on `BYDAY=TH,MO` and on `INTERVAL=1;BYDAY=MO` → no `recurrence`; a changed weekday and elastic → fixed send it; locked → never | R6, R7 | modify the test at line 100 |
| T7 | `choreForm.spec.js` | `apiFieldErrors` maps `recurrence` to `fixedRule` in fixed mode | R9 | modify the test at line 136 |
| T8 | `RoomView.spec.js` | read-only test with `FREQ=MONTHLY;BYDAY=FR,1FR`: paragraph shown, no toggle, PATCH `{ title }` only | R7 | modify the test at line 447 |
| T9 | `RoomView.spec.js` | add dialog: On fixed days, add Thu to the seeded day, interval 2 → POST rule; then all weekdays off → no request, `chore-fixed-error` shown | R1, R2, R5 | new |
| T10 | `RoomView.spec.js` | monthly day 30 shows the hint, day 15 not | R3, R4 | new |
| T11 | `RoomView.spec.js` | edit a `FREQ=WEEKLY;BYDAY=MO` chore: fields filled; PATCH answers 400 `{ recurrence }` after a weekday change → message in `chore-fixed-error`, no general message | R6, R9 | new |
| T12 | `ChoreRow.spec.js` | supported rule shows its text, `FREQ=MONTHLY;BYDAY=1FR` shows "On fixed days" | R8 | modify the test at line 72 |

Existing tests: the whole web suite, in particular `RoomView.spec.js:627` (fixed chore, `dueOn` only, must still send `{ dueOn }`) and `locales.spec.js`.

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`; the API is unchanged, so `npm --prefix api test` once at the end. Manual (task-testing): the dialog at 360 px wide in Romanian, the toggles wrap and every target is 44 px; a saved weekly chore appears on the right days in the calendar.

## Placeholders and tech debt

None. Closes TD-rooms-chores-views-3.

## Size

- Production code: about 240 changed lines in 7 files (`fixedRule.js` ~75, `choreForm.js` ~35, `ChoreRepeatFields.vue` ~80, dialog ~6, row ~4, locales ~40); new runtime dependencies: none
- Increment budget: fits

## Risks

- Canonical diff misses a stored variant and reschedules on a title edit: T6 covers order and `INTERVAL=1`; any other variant is locked (R7).
- `ChoreRepeatFields.vue` grows to about 125 lines: under the VUE-1 limit; split the fixed fields into a child component only if it passes 200.
- vue-i18n plural with named values (`t(key, named, plural)`): checked by T2.

## Changes since the previous version

-
