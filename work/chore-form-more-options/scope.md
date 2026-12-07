---
task: chore-form-more-options
artifact: scope
version: 1
status: confirmed            # draft | confirmed (only after the user confirms)
branch: chore-form-more-options
roadmap_item: chore-form-more-options
---

# Scope: More options in the chore form

## Goal

In the chore dialog a member can also set a chore's effort, importance, notification level, appliance and first (or next) due day, in a collapsible "More options" section, when adding and when editing a chore.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The chore dialog has a "More options" section, collapsed at every opening, holding the five fields of R2–R5 | Given the add or edit dialog, when it opens, then the section is collapsed and expands with one tap or Enter/Space on its header |
| R2 | Effort (light, medium, heavy = 1–3) and importance (low, normal, high = 1–3) are two 3-button toggles, at least 44 px each; a new chore starts at medium and normal, an edit at the stored values | Given a chore with effort 3 and importance 1, when its edit dialog's section opens, then "heavy" and "low" are selected |
| R3 | Notification level is a select with never, daily digest and push; a new chore starts at daily digest, an edit at the stored value | Given a new chore, when the section opens, then "daily digest" is selected and all three levels are offered |
| R4 | Appliance is a select with "None" and the room's appliances (by name); a new chore starts at None, an edit at the chore's appliance | Given a room with a dishwasher, when the user picks it for a new chore and saves, then the chore is linked to it and counts in that appliance's delete confirmation |
| R5 | Due day is a native date field limited to today–730 days ahead in the household's time zone; empty means "no choice": a new chore is then due today, an edit keeps its schedule; on edit a hint shows the current next due day, or "not scheduled" when it has none | Given an overdue chore, when the user edits only its title, then the PATCH has no `dueOn` and saving is not blocked |
| R6 | The form checks the new fields like the API before sending (effort and importance 1–3, notify one of three, appliance one of the room's or none, due day a real day in range) | Given a due day before today typed into the field, when the user saves, then a translated message shows next to it, the section is open and no request is sent |
| R7 | A new chore's POST body is exactly `title`, `roomId`, `recurrence`, `minutes`, `assignee`, `effort`, `importance`, `notify`, `applianceType` (null for None), plus `dueOn` only when a day is picked | Given valid input without a due day, when the user saves, then the POST body has exactly those nine fields |
| R8 | An edit's PATCH sends only changed fields, the new ones included (`applianceType` null removes the link); a picked due day is always sent and reschedules the chore (D71), also for a fixed chore (first rule day on or after it) and a done one-off (due again) | Given an edit that changes only the importance, when the user saves, then the PATCH body is `{ importance }`; given a picked due day, the row shows the answered due badge |
| R9 | A 400 naming `effort`, `importance`, `notify`, `applianceType` or `dueOn` shows the translated message next to that field and opens the section; other failures keep the general message (chores-crud-ui R7) | Given a PATCH on a fixed chore answered 400 `fields.dueOn`, when it returns, then the message shows next to the due day field in the opened section |

## Out of scope

- The `action` field (catalog action category): not in roadmap item 28; a new chore keeps no action, an edit keeps the stored one (follow-up `chore-form-action`, user's choice).
- Showing effort, importance, notify or the appliance in the chore row; `ChoreRow.vue` is unchanged.
- Creating or editing fixed rules (`chores-fixed-rule-form`), moving a chore to another room (`chore-move-ui`).
- Sending notifications: notify is only stored, for `daily-digest`.
- The general validation and HTTP message pass (`validation-messages`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Native `v-text-field type="date"` for the due day | gives `YYYY-MM-DD` directly, no time zone shift; the phone's own picker; `min`/`max` attributes | looks different per browser | chosen (user) |
| Vuetify `VDateInput` (in `lib/components` of the installed 4.3.6, not labs) | matches Vuetify | model is a value of the date adapter (a `Date` by default, unverified locally), a conversion to a day key that a zone could shift | rejected |
| Due day empty on edit, hint with the current day | an overdue chore never blocks a save; sending means rescheduling | one more hint text | chosen (user) |
| Due day prefilled with the next due day | shows the date in the field | an overdue chore shows a past day the API refuses if sent | rejected |
| 3-button toggles for effort and importance (as Repeat) | one tap, labels visible, the form's existing pattern | wider than a select at 360 px | chosen (user) |
| All three notify levels | matches the API and the stored values | push does nothing until `daily-digest` | chosen (user) |
| The section in its own component | `ChoreFormDialog.vue` is 183 lines against VUE-1's ~200 | one more component and props | chosen |

Sources:

- https://www.mintlify.com/vuetifyjs/vuetify/components/date-input
- https://www.mintlify.com/vuetifyjs/vuetify/advanced/date-adapters
- https://futurestud.io/tutorials/vue-js-3-bind-a-value-to-an-html-datetime-input

## Constraints and assumptions

- No API change: POST and PATCH already accept these fields (`api/src/validation/chores.js`: effort and importance 1–3, default 2; notify never/digest/push, default digest; `applianceType` null or a type of the room, else 400 on it, D68; `dueOn` today–730 days, D67, D71); a fixed chore's `dueOn` without a rule day answers 400 `fields.dueOn`.
- The household's today comes from the chores store's `timezone` (D29); the browser zone is never used.
- An appliance delete counts and cascades the chores by `appliance.type` (API `db/households.js`, web `ApplianceDeleteDialog`, computed from the chores store), so a linked chore joins its 409/cascade rule with no extra code.
- Vuetify 4.3.6 only, no new dependency; all text in `ro` and `en` (VUE-5); 44 px targets and 360 px width (VUE-6).

## Impact

- Code areas touched: `web/src/choreForm.js` (form, checks, bodies, field errors), `components/ChoreFormDialog.vue`, a new section component (for example `ChoreMoreOptions.vue`), `i18n/locales/rooms/{ro,en}.json`; the `choreForm` unit tests (the "exactly five fields" test changes).
- Blast radius: low; web only, the chore dialog; the API and the stores are unchanged.
- Increment budget: fits, about 180 production lines in 5 files (section ~100, helper ~50, dialog ~20, locale files).

## Split and placeholders

Not needed.

## Follow-ups

- chore-form-action: an Action select (None and the catalog actions) in the chore form's More options; a new chore has no action until then, an edit keeps the stored one.

## Open questions

- None
