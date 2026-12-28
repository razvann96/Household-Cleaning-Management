---
task: validation-on-blur
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Check form fields when they lose focus (slice 1)

## Summary

Each name, title and minutes field calls the check it already uses on Save when it loses focus, and keeps only its own error. Save is unchanged. No new message, key or dependency; web only.

## Context

- `RoomFormDialog.vue`, `ApplianceFormDialog.vue`, `OnboardingView.vue`: `submit()` holds an inline name check (`trimmed.length < 1 || > MAX_NAME_LENGTH`) that sets `nameError`. Each opening already resets `nameError` (R9 holds).
- `ChoreFormDialog.vue`: `submit()` assigns `errors = checkForm(form, members, { applianceTypes, today })` from `web/src/choreForm.js`; a watcher on `errors` opens "More options" for `MORE_FIELDS`.
- `docs/standards/vue.md` VUE-7: same rules as the API, message next to the field.
- Vuetify forwards a `blur` listener on `v-text-field` to its inner `<input>`, so `@blur` fires on a real focus loss (confirm in step 1 with the first test).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/components/RoomFormDialog.vue` | modify | `checkName()` shared by blur and Save |
| 2 | `web/src/components/ApplianceFormDialog.vue` | modify | same |
| 3 | `web/src/views/OnboardingView.vue` | modify | same |
| 4 | `web/src/components/ChoreFormDialog.vue` | modify | `checkField(field)` for title and minutes |
| 5 | `web/src/views/__tests__/RoomView.spec.js` | modify | blur tests for the room, appliance and chore dialogs |
| 6 | `web/src/views/__tests__/OnboardingView.spec.js` | modify | blur test for the household name |

## Steps

### Step 1. Room, appliance and onboarding name

In each file extract the inline check into a function that returns whether the name is valid, sets or clears `nameError`, and is used by both paths:

```js
// Same rule as checkName in the API (VUE-7); used on blur and on Save.
function checkName() {
  const trimmed = name.value.trim();
  const valid = trimmed.length >= 1 && trimmed.length <= MAX_NAME_LENGTH;
  nameError.value = valid ? null : "rooms.form.error.name"; // key as before in each file
  return valid;
}
```

`submit()` becomes `if (!checkName()) return;` followed by the existing `trimmed` use (keep `const trimmed = name.value.trim()` for the request). Add `@blur="checkName"` to the name `v-text-field`. Keep each file's own error key (`rooms.form.error.name`, `onboarding.error.name`).

On Save the later `nameError.value = null` before the request stays (a valid name has none).

### Step 2. Chore dialog title and minutes

Extract the check input so both paths share it, and add a per-field merge:

```js
const checkAll = () =>
  checkForm(form.value, chores.members, {
    applianceTypes: appliances.value.map((appliance) => appliance.type),
    today: today.value,
  });

// On blur only this field's entry is merged: other fields keep their state (R4, R5).
function checkField(field) {
  const { [field]: error, ...rest } = errors.value;
  errors.value = checkAll()[field] ? { ...rest, [field]: checkAll()[field] } : rest;
}
```

Write it without calling `checkAll()` twice (store the result in a const). `submit()` uses `errors.value = checkAll()`. Add `@blur="checkField('title')"` to the title field and `@blur="checkField('minutes')"` to the minutes field. Title and minutes are not in `MORE_FIELDS`, so the section stays closed.

### Step 3. Tests

Use the existing helpers in each spec; blur with `input.trigger("blur")` on the field's `input` (the dialogs render in the body: use the spec's `inBody`). Mock the store/API as the neighbouring tests do and assert `post`/`patch` not called.

## Interfaces and data

UI only: a blur on the fields above shows or clears that field's existing error text. No API, data or configuration change; no dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `RoomView.spec.js` | room dialog: empty name, blur shows the name error, no request | R1, R7 | new |
| T2 | `RoomView.spec.js` | room dialog: after an error, a valid name and blur clears it; typing alone keeps the error unchanged | R5, R8 | new |
| T3 | `RoomView.spec.js` | appliance dialog: 61-character name, blur shows the error | R2 | new |
| T4 | `OnboardingView.spec.js` | empty household name, blur shows the error | R3 | new |
| T5 | `RoomView.spec.js` | chore dialog: minutes `0`, blur shows only the minutes error | R4 | new |
| T6 | `RoomView.spec.js` | chore dialog just opened: blur on the empty title shows the title error; reopening starts clean | R6, R9 | new |
| T7 | existing Save tests of the four forms | Save still checks and sends nothing while invalid | R7 | existing |

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`. R9 is covered by the existing reset on open plus T6; no other check.

## Placeholders and tech debt

None. The other forms are the follow-up `validation-on-blur-settings` (scope).

## Size

- Production code: about 40 changed lines in 4 files; new runtime dependencies: none
- Increment budget: fits

## Risks

- `@blur` may not reach the input in Vuetify 4: T1 shows it at once; fall back to `@update:focused="(focused) => !focused && checkName()"`.
- Clicking Cancel blurs the field first and may show an error just before closing: accepted in the scope; the field's reserved message area keeps the buttons from moving.
