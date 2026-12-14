---
task: chores-fixed-rule-more
artifact: scope
version: 2
status: confirmed        # draft | confirmed (only after the user confirms)
branch: chores-fixed-rule-more
roadmap_item: new        # roadmap follow-up "chores-fixed-rule-more" (found in chores-fixed-rule-form)
---

# Scope: More monthly fixed rules in the chore form

## Goal

A member can create and edit a chore that repeats on the nth weekday of the month (for example the 2nd Tuesday) or every 2–12 months. Chore rows show these rules as text in Romanian and English. Until now only the API accepted these rules. Yearly rules move to the follow-up `chores-fixed-rule-yearly` (v2: split after plan critique round 1, C1).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Monthly in the fixed-days mode has a second toggle: "On day N" or "On the nth weekday" | Given "On fixed days", when the user picks Monthly then "On the nth weekday", then the ordinal and weekday selects show and the day select hides. |
| R2 | Monthly nth weekday: an ordinal (1st–4th, last) and a weekday | Given 2nd Tuesday, when saved, then the rule is `FREQ=MONTHLY;BYDAY=2TU` (last Friday: `BYDAY=-1FR`). |
| R3 | Both monthly kinds repeat every 1–12 months; `INTERVAL` is sent only above 1 | Given day 1 every 3 months, when saved, then the rule is `FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=1`. |
| R4 | On create, the nth weekday fields start from the household's today: its weekday and ordinal (days 29–31 give "last") | Given today 2026-12-14 (Monday), when Monthly → nth weekday is picked, then it shows 2nd Monday. |
| R5 | Editing a chore whose stored rule has one of the new monthly shapes fills the fields from it; PATCH sends `recurrence` only when the rule changed (canonical text) | Given `FREQ=MONTHLY;BYDAY=2TU;INTERVAL=3`, when only the title is edited, then the PATCH body has no `recurrence`. |
| R6 | Other fixed rules (every yearly rule, several ordinals, BYSETPOS…) stay read-only and kept, as today | Given `FREQ=MONTHLY;BYDAY=FR,1FR`, when the dialog opens, then it reads "On fixed days" with no rule fields. |
| R7 | Chore rows show the new shapes as text | In English, `FREQ=MONTHLY;INTERVAL=3;BYDAY=2TU` reads like "Every 3 months on the second Tuesday"; in Romanian like "La 3 luni, în a doua marți". |
| R8 | The existing checks, the day 29–31 hint and the API 400 display apply to the new fields | Given the API answers 400 `{ fields: { recurrence } }` for an nth-weekday rule, then the message shows under the fixed-rule fields. |

## Out of scope

- Yearly rules in the form and their text (follow-up `chores-fixed-rule-yearly`).
- API changes: `api/src/validation/rrule.js` and `recurrence.js` already accept and schedule these rules.
- Several ordinals in one rule, BYSETPOS, the 5th weekday.
- A preview of the next due days in the dialog; the calendar shows them.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Extend the hand-written `fixedRule.js` parse, build and text | No new dependency; same pattern as `chores-fixed-rule-form` | Handles only the chosen shapes (by design, R6) | chosen |
| `rrule` 2.8.1 in the web (`toText()`) | Formats every rule | Same rejection as in `chores-fixed-rule-form`: weak Romanian, runtime dependency | rejected |
| Weekly / Monthly, with a Monthly sub-toggle (Yearly added later) | Short labels, fit 360 px; the Google Calendar custom-recurrence model | One more control | chosen (user) |
| Split off Yearly vs accept a ~420–600-line overrun | Split keeps the budget (~300 lines) | One more task | split (user, 2026-12-14) |

Sources:

- https://developers.google.com/apps-script/reference/calendar/recurrence-rule (monthly by weekday)
- https://it.stonybrook.edu/help/kb/setting-up-a-recurring-repeating-meeting-in-google-calendar

## Constraints and assumptions

- Rules must pass the API allow-list. The API refuses a rule with no day in 730 days, so a monthly interval with day 29–31 can get a 400 (for example every 12 months on day 31 from a 30-day month); R8 shows it. This is expected, not a bug.
- Ordinals are words in both languages ("second", "a doua"), from translation keys.
- `ChoreRepeatFields.vue` (140 lines) would grow past about 200 lines (VUE-1), so the fixed fields move into a new `ChoreFixedFields.vue`. The moved block is counted in the size.
- Vuetify components only, 44 px touch targets (VUE-6), no inline styles; Romanian is the default language.

## Impact

- Code areas touched: `web/src/fixedRule.js`, `web/src/choreForm.js`, `ChoreRepeatFields.vue`, new `ChoreFixedFields.vue`, `rooms` locale files, unit tests.
- Blast radius: low to medium. Web only; the chore create and edit paths change, and the existing weekly and monthly-day rules must keep working.
- Increment budget: about 300 changed lines (insertions + deletions), 6–7 files, no new dependency.

## Split and placeholders

Yearly is split off; no placeholder is needed, because yearly rules stay read-only and kept (R6), as today.

## Follow-ups

- `chores-fixed-rule-yearly`: Yearly in the toggle; month and day, with the day list following the month's length (February up to 28); defaults from today (29 February gives 28); a month change clamps the day; yearly text in rows.

## Open questions

- None
