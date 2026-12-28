---
task: validation-on-blur-chore
artifact: scope
version: 1
status: confirmed
branch: validation-on-blur-chore
roadmap_item: validation-on-blur-chore
---

# Scope: Check the chore form's remaining typed fields when they lose focus (slice 3)

## Goal

Someone adding or editing a chore sees the error of the "Every N days" field and of the "More options" first-due-day field as soon as they leave it, not only after Save. Slices 1 and 2 (D238, D239) did the title and minutes fields and the settings forms; this slice finishes the chore dialog and the D238 series.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The "Every N days" field checks itself on blur with the same rule and message as Save | Given Repeat "after N days" and `0` in the field, when it loses focus, then its error shows and no request is sent |
| R2 | The "More options" first-due-day field checks itself on blur with the same rule and message as Save | Given a due day before today, when the field loses focus, then its error shows; an empty field shows none |
| R3 | A blur keeps only that field's error: it clears the field's error when valid and never adds or removes another field's error | Given an error on the title and a blur on a valid "Every N days", then the title error stays and the days field shows none |
| R4 | A blur on a field that is not shown (another Repeat choice, a locked fixed rule) shows no error | Given Repeat "once", when focus passes over the title and the minutes, then no `everyDays` error appears |
| R5 | Save keeps checking every field and sends nothing while one is invalid; the API's field errors stay as they are | Given `0` in "Every N days", when the user presses Save, then the error shows and no request is sent (as before) |
| R6 | An error stays until the next blur or Save re-checks the field (no check while typing) | Given a shown error, when the user types without leaving the field, then the error is unchanged |

## Out of scope

- The fixed-rule selects and weekday buttons (week interval, month day, ordinal, weekday, month interval, year month, day and interval): they offer only valid values, so they have no text to leave with an error; the "no weekday picked" error stays on Save.
- Re-checking while typing; changes to the checks, messages or API; new translation keys.
- Other forms (nothing left in the D238 series after this slice).
- New dependency.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `@blur` on the two fields calling the dialog's existing `checkField(field)` (D238); the children `ChoreRepeatFields` and `ChoreMoreOptions` pass the event up | Reuses `checkForm`; same messages as Save; no dependency | Two small `blur` emits | chosen |
| `@blur` on every repeat control including the selects | Matches the roadmap wording | Nothing to report: a select cannot hold an invalid value; extra code and tests for no gain | rejected |
| Vuetify `rules` with `validate-on="blur"` | Built in | A second error path beside `error-messages` (VUE-5, VUE-7) | rejected |
| A form library (vee-validate, Vuelidate) | Declarative | New runtime dependency; rewrite of the form | rejected |

Sources:

- https://vuetifyjs.com/en/components/text-fields/ (`blur` event, `error-messages`)
- `work/done/validation-on-blur/scope.md`, `work/done/validation-on-blur-settings/scope.md`, D238 and D239

## Constraints and assumptions

- Vue 3 with Vuetify 4; messages stay translation keys in RO and EN.
- `checkField(field)` in `ChoreFormDialog.vue` already merges one entry of `checkForm` into `errors`; the new fields reuse it.
- `checkForm` checks `everyDays` only while Repeat is "after N days" and `dueOn` only when a day is set and today is known; an empty due day is valid.
- The error watcher that opens "More options" on an error in its fields is already satisfied: the due field can only be blurred while the section is open.

## Impact

- Code areas touched: `web/src/components/ChoreRepeatFields.vue`, `ChoreMoreOptions.vue`, `ChoreFormDialog.vue` (wiring); the dialog's unit test.
- Blast radius: low; web only, Save behavior unchanged.
- Increment budget: fits (3 production files, a few lines each, no dependency).

## Split and placeholders

Not needed.

## Follow-ups

- None. Roadmap follow-up `validation-on-blur-chore` is this task; the "More options" due day and the repeat text field are covered, the selects need no check.

## Open questions

- None
