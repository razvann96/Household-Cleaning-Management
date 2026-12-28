---
task: validation-on-blur-settings
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Check settings fields when they lose focus (slice 2)

## Summary

The weekday-minutes fields, the digest time and the quiet-hours From and To fields run the check they already use on Save when they lose focus, and keep only their own error. Save is unchanged. No new message, key or dependency; web only. Repeats the approach of slice 1 (D238).

## Context

- `MemberPreferencesForm.vue`: `save()` sets `errors = checkForm(form)` (`memberPreferences.js`; one key per available day, `timeBudget` only from the API). `errors` is keyed by day.
- `DigestScheduleForm.vue`: `save()` sets `errors = checkSchedule(form)` (`digestSchedule.js`; keys `digestTime`, `from`, `to`, `quietHours`). `from`/`to` are checked only while `form.quiet`; `quietHours` only when both are valid and equal.
- Slice 1 (`work/done/validation-on-blur/plan.md`): `@blur` on `v-text-field` reaches the inner input in Vuetify 4 (tests use `input.trigger("blur")`).
- `docs/standards/vue.md` VUE-5, VUE-7: one error path (`error-messages`), same rules as Save.
- A disabled input never receives focus, so R8 holds for a switched-off day; `checkForm` also skips it, so a stray call would add nothing.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/components/MemberPreferencesForm.vue` | modify | `checkField(day)`; `@blur` on each minutes field |
| 2 | `web/src/components/DigestScheduleForm.vue` | modify | `checkField(field)`; `@blur` on digest time, From, To |
| 3 | `web/src/views/__tests__/SettingsView.spec.js` | modify | blur tests for the preferences form |
| 4 | `web/src/components/__tests__/DigestScheduleForm.spec.js` | modify | blur tests for the digest form |

## Steps

### Step 1. Preferences form

Add next to `save()`, and use it from the template with `@blur="checkField(day)"` on the minutes `v-text-field`:

```js
// On blur only this day's entry is merged: other days keep their state (R4).
function checkField(day) {
  const { [day]: _old, ...rest } = errors.value;
  const error = checkForm(form.value)[day];
  errors.value = error ? { ...rest, [day]: error } : rest;
}
```

Use a name for the dropped value that passes the ESLint unused-variable rule (check `npm run lint`; if it complains, build `rest` with a copy and `delete`). `timeBudget` stays in `rest`, so a blur never touches it. No call while typing (R7): only `@blur`.

### Step 2. Digest form

Same helper over `checkSchedule`, for the fields the form owns; `quietHours` is never copied or cleared on blur (R5):

```js
const BLUR_FIELDS = ["digestTime", "from", "to"];

function checkField(field) {
  const { [field]: _old, ...rest } = errors.value;
  const error = checkSchedule(form.value)[field];
  errors.value = error ? { ...rest, [field]: error } : rest;
}
```

Add `@blur="checkField('digestTime')"`, `@blur="checkField('from')"`, `@blur="checkField('to')"` to the three fields (drop `BLUR_FIELDS` if unused; it is only documentation). From and To exist only while `form.quiet`, so a hidden field cannot blur; `checkSchedule` skips them when quiet is off (R3, R8). `rest` keeps `quietHours`, so a blur never removes an error that Save set.

### Step 3. Tests

Follow the neighbouring tests: `setValue` then `trigger("blur")` on the field's `input`; for the request assert `patch` is not called.

## Interfaces and data

UI only: a blur on the fields above shows or clears that field's existing error text. No API, data or configuration change; no dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `SettingsView.spec.js` | Tuesday minutes `601`, blur shows the minutes error, `patch` not called | R1 | new |
| T2 | `SettingsView.spec.js` | error on Monday (Save), valid Tuesday blur: Monday error stays, Tuesday none; typing in Monday keeps its error until blur | R4, R7 | new |
| T3 | `DigestScheduleForm.spec.js` | empty digest time, blur shows the time error | R2 | new |
| T4 | `DigestScheduleForm.spec.js` | quiet on, empty To, blur on To shows only the To error; From none | R3 | new |
| T5 | `DigestScheduleForm.spec.js` | From equal To, blur shows no `quietHours` error; Save shows it and sends nothing | R5, R6 | new |
| T6 | existing Save tests of both forms | Save still checks every field and sends nothing while one is invalid | R6 | existing |

R8: covered by the disabled input and `checkForm` (existing); no new test. Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`.

## Placeholders and tech debt

None. The chore repeat and "More options" fields are the follow-up `validation-on-blur-chore` (scope).

## Size

- Production code: about 25 changed lines in 2 files; new runtime dependencies: none
- Increment budget: fits

## Risks

- Clicking Save blurs the focused field first, so its error may show a moment before Save re-checks everything: same result, accepted as in slice 1.
- A valid blur in the digest form while a `quietHours` error shows leaves that error until Save (R5): intended.
