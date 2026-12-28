---
task: validation-on-blur-chore
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Check the chore form's remaining typed fields on blur (slice 3)

## Summary

The chore dialog already checks the title and minutes on blur through `checkField(field)` (D238). The "Every N days" field (in `ChoreRepeatFields`) and the first-due-day field (in `ChoreMoreOptions`) are child components, so each gets a `check` event that fires on the field's blur; the dialog answers with `checkField("everyDays")` or `checkField("dueOn")`. No change to checks, messages, API or translations.

## Context

- `web/src/components/ChoreFormDialog.vue`: `checkField(field)` merges one entry of `checkForm` into `errors`; title and minutes already use `@blur`.
- `web/src/choreForm.js`: `checkForm` checks `everyDays` only while Repeat is "elastic" and `dueOn` only when a day and today are set; an empty due day is valid. This already gives R4 and the empty case of R2.
- Vue standards: VUE-5 (no new text), VUE-7 (same messages as Save and the API).
- `web/src/views/__tests__/RoomView.spec.js`: the chore dialog's blur tests (minutes, title) show the pattern; helpers `input(name)`, `field(name)`, `click`, `save`, `sectionOpen`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/components/ChoreRepeatFields.vue` | modify | declare `check` emit; `@blur` on the "Every N days" field |
| 2 | `web/src/components/ChoreMoreOptions.vue` | modify | declare `check` emit; `@blur` on the due-day field |
| 3 | `web/src/components/ChoreFormDialog.vue` | modify | `@check` on both children calls `checkField` |
| 4 | `web/src/views/__tests__/RoomView.spec.js` | modify | three tests |

## Steps

### Step 1. ChoreRepeatFields

Add `const emit = defineEmits(["check"]);` (the file has `defineProps(...)` without a constant; keep it). On the `chore-days` text field add `@blur="emit('check')"`. The selects and weekday buttons stay unchanged (out of scope).

### Step 2. ChoreMoreOptions

Add `const emit = defineEmits(["check"]);` and `@blur="emit('check')"` on the `chore-due` text field.

### Step 3. ChoreFormDialog

```vue
<ChoreRepeatFields ... :errors="errors" @check="checkField('everyDays')" />
<ChoreMoreOptions ... :errors="errors" @check="checkField('dueOn')" />
```

`checkField` only touches its own entry, so R3 and R6 hold (no `watch` on the values, no check while typing). Save is untouched (R5). An error on `dueOn` already opens "More options" through the existing watcher; the field can only be blurred while the section is open.

### Step 4. Tests

Add to the `chores` describe in `RoomView.spec.js`, beside the existing blur tests.

## Interfaces and data

UI only: two components gain a `check` event (no payload). No endpoint, data model, configuration or dependency changes.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `RoomView.spec.js` | title blurred empty (error shows), then `0` in "Every N days" and blur: days error shows, title error stays, no request; a valid value and blur clears only the days error | R1, R3 | new |
| T2 | `RoomView.spec.js` | open "More options": a due day before today and blur shows the due error; clearing the field and blur shows none; typing in a field with an error leaves it unchanged until blur | R2, R6 | new |
| T3 | `RoomView.spec.js` | Repeat "once": blur title and minutes shows no `everyDays` error | R4 | new |
| T4 | existing chore Save tests (invalid days, API field errors) | Save still checks all fields and the API's errors still show | R5 | existing |

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`. R6 for the days field is covered by the rule that no watcher exists; T2 shows it on the due field.

## Placeholders and tech debt

None.

## Size

- Production code: about 8 changed lines in 3 files; new runtime dependencies: none
- Increment budget: fits

## Risks

- `blur` on a Vuetify `v-text-field` of `type="date"` may fire when the native picker opens: T2 shows the behavior; if it misfires, use `@update:focused="(focused) => !focused && emit('check')"` on that field.
- A clearable field's clear button may not blur the input: the error then waits for the next blur or Save, which matches R6.
