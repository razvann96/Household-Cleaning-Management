---
task: chores-fixed-rule-more
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: chores-fixed-rule-more
roadmap_item: new        # roadmap follow-up "chores-fixed-rule-more" (found in chores-fixed-rule-form)
---

# Scope: More fixed repeat rules in the chore form

## Goal

A member can create and edit a chore that repeats on the nth weekday of the month (for example the 2nd Tuesday), on a date every year (for example 14 December), or every 2–12 months. Chore rows show these rules as text in Romanian and English. Until now only the API accepted these rules.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The fixed-days mode toggle has Weekly, Monthly and Yearly; Monthly has a second toggle: "On day N" or "On the nth weekday" | Given "On fixed days", when the user picks Monthly then "On the nth weekday", then the ordinal and weekday selects show and the day select hides. |
| R2 | Monthly nth weekday: an ordinal (1st–4th, last) and a weekday | Given 2nd Tuesday, when saved, then the rule is `FREQ=MONTHLY;BYDAY=2TU` (last Friday: `BYDAY=-1FR`). |
| R3 | Both monthly kinds repeat every 1–12 months; `INTERVAL` is sent only above 1 | Given day 1 every 3 months, when saved, then the rule is `FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=1`. |
| R4 | Yearly: a month and a day, every year; the day list follows the month's length, with February up to 28 | Given December 14, when saved, then the rule is `FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=14`; February offers no 29, April no 31. |
| R5 | On create, the new fields start from the household's today: its weekday and ordinal (days 29–31 give "last"), its month and its day (29 February gives 28) | Given today 2026-12-14 (Monday), when Monthly → nth weekday is picked, then it shows 2nd Monday; Yearly shows 14 December. |
| R6 | A month change in Yearly that makes the picked day invalid moves it to the month's last allowed day | Given 31 January, when the month becomes April, then the day becomes 30. |
| R7 | Editing a chore whose stored rule has one of the new shapes fills the fields from it; PATCH sends `recurrence` only when the rule changed (canonical text) | Given `FREQ=YEARLY;BYMONTHDAY=14;BYMONTH=12`, when only the title is edited, then the PATCH body has no `recurrence`. |
| R8 | Other fixed rules (several ordinals, BYSETPOS, yearly with interval or several months, 29 February…) stay read-only and kept, as today | Given `FREQ=MONTHLY;BYDAY=FR,1FR`, when the dialog opens, then it reads "On fixed days" with no rule fields. |
| R9 | Chore rows show the new shapes as text | In English, `FREQ=MONTHLY;INTERVAL=3;BYDAY=2TU` reads like "Every 3 months on the second Tuesday" and `FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=14` like "Every year on 14 December"; Romanian like "La 3 luni, în a doua marți" and "Anual, pe 14 decembrie". |
| R10 | The existing checks, the day 29–31 hint and the API 400 display apply to the new fields | Given the API answers 400 `{ fields: { recurrence } }` for a yearly rule, then the message shows under the fixed-rule fields. |

## Out of scope

- API changes: `api/src/validation/rrule.js` and `recurrence.js` already accept and schedule these rules.
- 29 February, yearly intervals above 1, several months or ordinals in one rule, BYSETPOS, the 5th weekday.
- A preview of the next due days in the dialog; the calendar shows them.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Extend the hand-written `fixedRule.js` parse, build and text; month names and day formats from `Intl.DateTimeFormat` | No new dependency; same pattern as `chores-fixed-rule-form` | Handles only the chosen shapes (by design, R8) | chosen |
| `rrule` 2.8.1 in the web (`toText()`) | Formats every rule | Same rejection as in `chores-fixed-rule-form`: weak Romanian, runtime dependency | rejected |
| Weekly / Monthly / Yearly, with a Monthly sub-toggle | Short labels, fit 360 px; the Google Calendar custom-recurrence model | One more control | chosen (user) |
| Four flat modes in one toggle | One control | Long labels wrap at 360 px | rejected |

Sources:

- https://developers.google.com/apps-script/reference/calendar/recurrence-rule (monthly by weekday, yearly patterns)
- https://it.stonybrook.edu/help/kb/setting-up-a-recurring-repeating-meeting-in-google-calendar
- https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/DateTimeFormat

## Constraints and assumptions

- Rules must pass the API allow-list; the API refuses a rule with no day in 730 days, so 29 February is left out (TD-completions-api-1).
- Ordinals are words in both languages ("second", "a doua"), from translation keys.
- `ChoreRepeatFields.vue` (140 lines) would pass about 200 lines (VUE-1): the fixed fields move into a new `ChoreFixedFields.vue`.
- Vuetify components only, 44 px touch targets (VUE-6), no inline styles; Romanian is the default language.

## Impact

- Code areas touched: `web/src/fixedRule.js`, `web/src/choreForm.js`, `ChoreRepeatFields.vue`, new `ChoreFixedFields.vue`, `rooms` locale files, unit tests.
- Blast radius: low to medium. Web only; the chore create and edit paths change, and the existing weekly and monthly rules must keep working.
- Increment budget: fits (about 250 production lines, 6–7 files, no new dependency).

## Split and placeholders

Not needed.

## Follow-ups

- None new.

## Open questions

- None
