---
task: chores-fixed-rule-yearly
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: chores-fixed-rule-yearly
roadmap_item: new        # roadmap follow-up "chores-fixed-rule-yearly" (found in chores-fixed-rule-more)
---

# Scope: Yearly fixed rules in the chore form

## Goal

A member can create and edit a chore that repeats once a year, or every 2 years, on a set day (for example 15 March). Chore rows show the rule as text in Romanian and English. Until now only the API accepted yearly rules; the form showed them as read-only.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The fixed-days toggle gets a third choice, Yearly, next to Weekly and Monthly | Given "On fixed days", when the user picks Yearly, then a month select, a day select and an interval select show, and the weekly and monthly fields hide. |
| R2 | Yearly saves a month, a day and an interval of 1 or 2 years; `INTERVAL` is sent only for 2 | Given 15 March every 2 years, when saved, then the rule is `FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15`. |
| R3 | The day list follows the month's length, with February up to 28 | Given April, when the day select opens, then it lists 1–30; given February, 1–28. |
| R4 | A month change clamps the day to the new month's last listed day | Given 31 January, when the month changes to February, then the day becomes 28. |
| R5 | On create, the yearly fields start from the household's today; 29 February gives 28 February | Given today 2026-12-15, when Yearly is picked, then it shows 15 December every year; given today 2028-02-29, then 28 February. |
| R6 | Editing a chore whose stored rule has the yearly shape fills the fields from it; PATCH sends `recurrence` only when the rule changed (canonical text) | Given `FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=15`, when only the title is edited, then the PATCH body has no `recurrence`. |
| R7 | Other yearly rules stay read-only and kept, as today: no `BYMONTH`, several months or days, `BYDAY`, `BYSETPOS`, day -1, 29 February, an interval above 2 | Given `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29`, when the dialog opens, then it reads "On fixed days" with no rule fields. |
| R8 | Chore rows show the yearly shape as text | In English, `FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15` reads like "Every 2 years on 15 March"; in Romanian like "La 2 ani, pe 15 martie". |
| R9 | The existing checks and the API 400 display apply to the yearly fields | Given the API answers 400 `{ fields: { recurrence } }` for a yearly rule, then the message shows under the fixed-rule fields. |

## Out of scope

- API changes: `api/src/validation/rrule.js` and `recurrence.js` already accept and schedule these rules.
- A yearly nth weekday (`FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU`), a "last day" item, 29 February, intervals of 3 or more years (all stay read-only, R7).
- A preview of the next due days in the dialog; the calendar shows them.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Extend the hand-written `fixedRule.js` parse, build and text | No new dependency; same pattern as the two earlier fixed-rule tasks | Handles only the chosen shape (by design, R7) | chosen |
| `rrule` 2.8.1 in the web (`toText()`) | Formats every rule | Rejected twice before: weak Romanian, runtime dependency | rejected |
| Interval 1–2 vs every year only | 1–2 fits the API's 731-day search window (`SEARCH_DAYS`); 3+ would always get a 400 | One more select | 1–2 (user) |
| Days 1..month length vs a "last day" item | No leap-day rule, so TD-completions-api-1 is never hit from the form | The last day of February is 28, also in leap years | days only (user) |
| Day of the month only vs also nth weekday | Fits the budget | Yearly nth-weekday rules stay read-only | day only (user) |

Sources:

- https://www.rfc-editor.org/rfc/rfc7529.html (skipping invalid dates, such as 29 February in RRULE)
- https://developers.google.com/apps-script/reference/calendar/recurrence-rule (yearly rules)

## Constraints and assumptions

- Rules must pass the API allow-list. A yearly rule with `INTERVAL=2` has its next day within the API's 731-day search, because the form offers no 29 February.
- Month names come from `Intl.DateTimeFormat` in the UI locale (as the weekday names do); the day and month in row text are formatted by `Intl` too ("15 March", "15 martie").
- The yearly fields go in a new `ChoreYearlyFields.vue`, as Monthly's are in `ChoreMonthlyFields.vue`, so `ChoreRepeatFields.vue` (134 lines) stays under about 200 lines (VUE-1).
- Vuetify components only, 44 px touch targets (VUE-6), no inline styles; Romanian is the default language.

## Impact

- Code areas touched: `web/src/fixedRule.js`, `web/src/choreForm.js`, `ChoreRepeatFields.vue`, new `ChoreYearlyFields.vue`, `rooms` locale files, unit tests.
- Blast radius: low. Web only; the chore create and edit paths change, and the existing weekly and monthly rules must keep working.
- Increment budget: fits, about 150–200 changed lines in 5–6 files, no new dependency.

## Split and placeholders

None needed.

## Follow-ups

- `chores-fixed-rule-yearly-weekday`: Yearly on the nth weekday of a month (for example the last Sunday of March), only if wanted.

## Open questions

- None
