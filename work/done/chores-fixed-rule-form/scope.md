---
task: chores-fixed-rule-form
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: chores-fixed-rule-form
roadmap_item: new        # roadmap follow-up "chores-fixed-rule-form" (found in chores-crud-ui)
---

# Scope: Fixed repeat rules in the chore form

## Goal

A member can create and edit a chore that repeats on fixed calendar days (chosen weekdays, or a day of the month) from the web app. Chore rows then show the rule as readable text in Romanian and English. Until now only the API could create these rules (brief, module 3, MVP: two recurrence types).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The chore dialog's Repeat toggle has three choices: After X days, Once, On fixed days, on both create and edit | Given the add or edit dialog, when the user picks "On fixed days", then the fixed-rule fields show and the days field hides. |
| R2 | Weekly mode: one or more weekdays (Monday first), every 1–4 weeks | Given weekly mode with Mon and Thu every 2 weeks, when saved, then the body holds `{ type: "fixed", rule: "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH" }` (no `INTERVAL` when it is 1). |
| R3 | Monthly mode: a day from 1 to 31, or "last day of the month" | Given monthly mode on day 15 (or last day), when saved, then the rule is `FREQ=MONTHLY;BYMONTHDAY=15` (or `BYMONTHDAY=-1`). |
| R4 | Days 29–31 show a hint that months without that day are skipped | Given monthly mode, when the day is 29, 30 or 31, then the hint shows; for 1–28 it does not. |
| R5 | Client checks before Save, with translated messages: weekly needs at least one weekday; the interval is 1–4; the day is 1–31 | Given weekly mode with no weekday, when Save is pressed, then no request is sent and the field shows its error. |
| R6 | Editing a chore whose stored rule has a supported shape fills the fields from it; PATCH sends `recurrence` only when the rule or the type changed | Given a chore `FREQ=WEEKLY;BYDAY=MO`, when only the title is edited, then the PATCH body has no `recurrence`. |
| R7 | A stored fixed rule with another shape (yearly, nth weekday, BYSETPOS…) stays read-only and is kept | Given a chore `FREQ=MONTHLY;BYDAY=FR,1FR`, when the dialog opens, then it reads "On fixed days" with no rule fields, and a save without a type change sends no `recurrence`. |
| R8 | Chore rows show a supported rule as text; other fixed rules keep "On fixed days" | Given `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH` in English, then the row reads like "Every 2 weeks on Monday and Thursday"; in Romanian it reads like "La 2 săptămâni: luni și joi". |
| R9 | An API 400 on `recurrence` is shown on the fixed-rule fields | Given the API answers 400 `{ fields: { recurrence } }` for a fixed rule, then the message shows under the rule fields, not as the general error. |

## Out of scope

- Yearly rules, "the nth weekday of the month", BYSETPOS and intervals above 4 weeks or above 1 month in the form (R7 keeps them).
- API changes: the API already validates and schedules fixed rules (`chores-fixed-rules`, `chores-write-api`).
- A rule preview of the next due days in the dialog; the calendar already shows them.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Hand-written rule build and parse for the two shapes, with `Intl.DateTimeFormat` (weekday names) and `Intl.ListFormat` (lists) for the text | No new dependency; correct Romanian and English from the platform | Handles only the supported shapes (by design, R7) | chosen |
| `rrule` 2.8.1 in the web (`toText()`) | Formats every rule | English-centred: Romanian needs a custom language object, and plurals don't work well (issue #13); adds a runtime dependency to the web bundle; last release 2023 | rejected |
| Free RRULE text field | Smallest UI | Not usable by household members; errors only from the API | rejected |

Sources:

- https://github.com/jkbrzt/rrule (README, `toText` and i18n)
- https://www.github.com/jkbrzt/rrule/issues/13 (non-English `toText` limits)
- https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/ListFormat
- https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/DateTimeFormat

## Constraints and assumptions

- The rule text must pass the API's allow-list (`api/src/validation/rrule.js`); the API computes `since` and refuses a rule with no day in 730 days.
- Switching to fixed mode on create starts with the household's today: its weekday (weekly) or its day of the month (monthly); weekly is the default mode.
- A picked due day (More options) still reschedules, as today (D71).
- Vuetify components only, 44 px touch targets (VUE-6), no inline styles; Romanian is the default language.

## Impact

- Code areas touched: `web/src/choreForm.js`, `web/src/components/ChoreRepeatFields.vue`, `ChoreFormDialog.vue`, `ChoreRow.vue`, a new rule helper (for example `web/src/fixedRule.js`), `rooms` locale files, unit tests.
- Tech debt: closes TD-rooms-chores-views-3 (recurrence text only for `elastic`).
- Blast radius: low to medium. Web only; the chore create and edit paths change, and the API is unchanged.
- Increment budget: fits (about 200–250 production lines, 6–7 files, no new dependency).

## Split and placeholders

Not needed.

## Follow-ups

- chores-fixed-rule-more: yearly and "nth weekday of the month" rules in the form, and text for them in the row, if wanted.

## Open questions

- None
