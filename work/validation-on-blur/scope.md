---
task: validation-on-blur
artifact: scope
version: 1
status: confirmed
branch: validation-on-blur
roadmap_item: validation-on-blur
---

# Scope: Check form fields when they lose focus (slice 1)

## Goal

A user who leaves a name, title or minutes field in a dialog or on the onboarding page sees its error at once, not only after pressing Save. Slice 1 covers the single-field name forms and the two text fields of the chore dialog; the other forms follow.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The room form checks the name when the field loses focus, with the same rule and message as Save | Given the room form with an empty name, when the name field loses focus, then its error shows and no request is sent |
| R2 | The appliance form checks the name on blur | Given the appliance form with a name over 60 characters, when the field loses focus, then the name error shows |
| R3 | The onboarding household name is checked on blur | Given the onboarding page with an empty household name, when the field loses focus, then its error shows |
| R4 | The chore dialog checks the title and the minutes on blur, each alone | Given the chore dialog with minutes `0`, when the minutes field loses focus, then only the minutes error shows; the other fields show none |
| R5 | A blur on a valid field clears that field's error and sets none elsewhere | Given a shown name error and a corrected name, when the field loses focus, then the error is gone |
| R6 | Any blur checks, including an untouched empty required field | Given a freshly opened create dialog, when the user tabs through the empty title, then the title error shows |
| R7 | Save keeps checking every field and sends nothing while one is invalid | Given an invalid field, when the user presses Save, then the error shows and no request is sent (as before) |
| R8 | An error stays until the next blur or Save re-checks the field (no check while typing) | Given a shown error, when the user types without leaving the field, then the error is unchanged |
| R9 | Closing and reopening a form starts clean | Given an error shown by a blur, when the dialog is closed and reopened, then no error shows |

## Out of scope

- Settings forms (member preferences, digest and quiet hours, away period), the chore repeat fields (every N days, fixed rules) and the "More options" fields: follow-up `validation-on-blur-settings`.
- Re-checking while typing; changes to the checks themselves or to the API.
- New messages or translation keys: the existing ones are reused.
- New dependency.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `@blur` handler per field calling the existing check, keeping only that field's error | Reuses the checks; no new dependency; same messages as Save | One small handler per form | chosen |
| Vuetify `rules` prop with `validate-on="blur"` | Built in | A second error path beside the existing `error-messages`; breaks VUE-5/VUE-7 (one set of rules shared with the API checks) | rejected |
| A form library (vee-validate, Vuelidate) | Declarative rules | New runtime dependency; rewrite of every form | rejected |

Sources:

- https://vuetifyjs.com/en/components/text-fields/ (`validate-on`, `error-messages`)
- `docs/standards/vue.md` (forms check like the API, messages next to the field)

## Constraints and assumptions

- Vue 3 with Vuetify 4 (current stack); messages stay translation keys in RO and EN.
- The chore dialog's `checkForm` runs on the whole form; on blur only the blurred field's entry is merged into `errors`, so the "More options" watcher does not open the section for a blur.
- Cancel must still work: a blur caused by clicking Cancel may show an error just before the dialog closes (R9 resets it on the next opening).

## Impact

- Code areas touched: `web/src/components/RoomFormDialog.vue`, `ApplianceFormDialog.vue`, `ChoreFormDialog.vue`, `web/src/views/OnboardingView.vue`; their unit tests.
- Blast radius: low; web only, Save behavior unchanged.
- Increment budget: fits (4 production files, well under 300 lines, no dependency).

## Split and placeholders

Not needed beyond the split of the remaining forms below.

## Follow-ups

- validation-on-blur-settings: the same on blur for member preferences, digest schedule, away period and the chore repeat and "More options" fields.

## Open questions

- None
