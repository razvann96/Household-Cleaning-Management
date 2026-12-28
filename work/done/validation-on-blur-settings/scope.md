---
task: validation-on-blur-settings
artifact: scope
version: 1
status: confirmed
branch: validation-on-blur-settings
roadmap_item: validation-on-blur-settings
---

# Scope: Check settings fields when they lose focus (slice 2)

## Goal

A member who leaves a weekday-minutes field in Settings › Preferences, or the digest time, quiet-hours From or To field in Settings › Notifications, sees that field's error at once, not only after Save. Slice 1 (D238) did the name, title and minutes fields of the dialogs; this slice does the settings forms.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Each weekday-minutes field of the member preferences checks itself on blur, with the same rule and message as Save | Given an available day with minutes `601`, when its field loses focus, then its error shows and no request is sent |
| R2 | The digest time field checks itself on blur | Given the digest form with an empty time, when the field loses focus, then the time error shows |
| R3 | The quiet-hours From and To fields each check their own format on blur (only while quiet hours are on) | Given quiet hours on and an empty To, when To loses focus, then only the To error shows; From shows none |
| R4 | A blur keeps only that field's error: it clears the field's error when valid and never adds or removes another field's error | Given an error on Monday and a blur on a valid Tuesday, then the Monday error stays and Tuesday shows none |
| R5 | The combined checks stay on Save: From equal to To (`quietHours`) and the API's field errors | Given From equal to To, when To loses focus, then no `quietHours` error shows; when the user presses Save, it shows and nothing is sent |
| R6 | Save keeps checking every field and sends nothing while one is invalid | Given an invalid field, when the user presses Save, then the error shows and no request is sent (as before) |
| R7 | An error stays until the next blur or Save re-checks the field (no check while typing) | Given a shown error, when the user types without leaving the field, then the error is unchanged |
| R8 | A blur on a disabled day (switched off) or on a hidden field shows no error | Given a day switched off, when focus passes over it, then no error shows |

## Out of scope

- The away period (a date-range picker with no text field to leave; it already clears its error on change) and Save-only checks of the combined quiet-hours rule.
- The chore repeat fields (every N days, week interval, fixed rules) and the "More options" fields: follow-up `validation-on-blur-chore`.
- Re-checking while typing; changes to the checks, messages or API; new translation keys.
- New dependency.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `@blur` handler per field calling the existing pure check and keeping only that field's entry (as slice 1) | Reuses `checkForm` and `checkSchedule`; same messages as Save; no dependency | One small handler per form | chosen |
| Vuetify `rules` with `validate-on="blur"` | Built in | A second error path beside `error-messages` (VUE-5, VUE-7) | rejected |
| A form library (vee-validate, Vuelidate) | Declarative | New runtime dependency; rewrite of the forms | rejected |

Sources:

- https://vuetifyjs.com/en/components/text-fields/ (`validate-on`, `error-messages`)
- `work/done/validation-on-blur/scope.md` and D238 (the approach this slice repeats)

## Constraints and assumptions

- Vue 3 with Vuetify 4; messages stay translation keys in RO and EN.
- `checkForm` (`memberPreferences.js`) and `checkSchedule` (`digestSchedule.js`) already return one key per field; on blur the handler takes only the blurred field's entry from a full check and copies it into `errors`.
- Only an available day is checked, as in `checkForm`; `quietHours` is set by Save only, so a blur never clears or sets it.

## Impact

- Code areas touched: `web/src/components/MemberPreferencesForm.vue`, `DigestScheduleForm.vue`; their unit tests (`SettingsView.spec.js` or the component specs).
- Blast radius: low; web only, Save behavior unchanged.
- Increment budget: fits (2 production files, well under 300 lines, no dependency).

## Split and placeholders

Not needed beyond the follow-up below.

## Follow-ups

- validation-on-blur-chore: the same on blur for the chore repeat fields and the "More options" due day (roadmap follow-up `validation-on-blur-settings` is renamed to this).

## Open questions

- None
