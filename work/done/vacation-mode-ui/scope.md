---
task: vacation-mode-ui
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: vacation-mode-ui
roadmap_item: new        # follow-up "vacation-mode-ui" from vacation-mode
---

# Scope: Vacation mode in the web app (Settings away dates, Today away state)

## Goal

A member sets, changes or clears their away period in Settings, and on an away day Today tells them they are away, until when, and lets them end the period with "I'm back". Until now the period could only be set through `PATCH /api/me`.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Settings has an "Away" section showing the saved period (none, upcoming, ongoing, or ended) from the profile | Given a profile with `away: { from, to }`, when Settings opens, then the section shows both days formatted in the app language |
| R2 | The member picks the period in one Vuetify `VDateInput` with `multiple="range"` and saves it with `PATCH /api/me` `{ away: { from, to } }` | Given a picked range, when Save is pressed, then one PATCH is sent, the section shows the saved period and a "Saved" message |
| R3 | Before sending, the web checks the API's rules: a complete range, at most 90 days, `to` not before yesterday, `from` at most 365 days ahead; `fields.away` from a 400 is shown under the field; the picked range stays | Given a 91-day range, when Save is pressed, then no request is sent and the field shows the error; given a 400 with `fields.away`, then its message is shown |
| R4 | A Clear button removes the period with `PATCH /api/me` `{ away: null }` | Given a saved period, when Clear is pressed, then one PATCH with `away: null` is sent and the section shows no period |
| R5 | While the return is still being spread (the household's today is after `to` and at most `min(7, period length)` days after it), a hint under Clear says that clearing now brings the chores that fell due while away all at once | Given `to` = yesterday, when Settings opens, then the hint is shown; given `to` 10 days ago or a future period, then it is not |
| R6 | On an away day (the plan has `away`), Today shows an away state instead of the plan or the empty state: "You are away until <to>; your chores go to the others as shared chores" and an "I'm back" button | Given a plan with `away: { from, to }`, when Today loads, then the away message with `to` formatted in the app language and the button are shown, and no chore rows |
| R7 | "I'm back" ends the period: `PATCH /api/me` `{ away: { from, to: yesterday } }` (household day), so the return spread still applies; `{ away: null }` when yesterday is before `from` or before the API's limit; then Today reloads the plan | Given a period started 3 days ago, when "I'm back" is pressed, then the PATCH sends `to` = yesterday and the plan is loaded again; given a period starting today, then it sends `away: null` |
| R8 | A failed save, clear or "I'm back" shows an error with the reason (`apiErrors.js`) and keeps the current state; the button cannot be pressed twice while a request runs | Given the API answers 500, when "I'm back" is pressed, then an error alert is shown and the away state stays |
| R9 | The date picker (month and weekday names, first day of the week, formatted dates) follows the app language, Romanian or English, also after a language switch | Given the app in Romanian, when the picker opens, then month and weekday names are Romanian; after switching to English they are English |

## Out of scope

- Showing other members who is away (the plan never returns other members' periods, D136).
- Away days on the calendar (`calendar-vacation`), pausing the whole household (`household-pause`).
- Showing which chores are being spread after the return; the "overdue" badges in the chore lists (D133).
- API changes: none.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Vuetify `VDateInput` with `multiple="range"` (core in Vuetify 4.3.6) | One field and one calendar for the range; already installed | Locale must be wired to vue-i18n; harder to drive in tests | chosen (user's choice) |
| Two native `type="date"` fields | Same as the chore form and Postpone dialog; the phone's own picker | Two fields for one range | rejected |
| Labs `VDateRangePicker` | Purpose-built range picker | Labs API may change | rejected |
| "I'm back" sends `away: null` | Simplest | Cancels the return spread: every chore due while away arrives at once | rejected |
| "I'm back" shortens `to` to yesterday | Keeps the spread (D133) | One fallback to `null` when the period starts today | chosen |
| Today: message and a link to Settings only | Smaller | One more step to end the period | rejected (user's choice) |

Sources:

- https://vuetifyjs.com/en/components/date-inputs/ (VDateInput, `multiple: 'range'`)
- https://www.mintlify.com/vuetifyjs/vuetify/components/date-input (docs mirror: range example, array model)
- https://vuetifyjs.com/en/features/internationalization/ (Vuetify locale and vue-i18n adapter)
- https://intercom.help/habitify-app/en/articles/6178415-how-to-schedule-time-off-for-off-mode (Habitify: start and end dates, resume early)

## Constraints and assumptions

- The API of `vacation-mode` is unchanged: `away` in `GET`/`PATCH /api/me` and in the plan (D132–D136); its checks use the UTC day (D135), the web compares with the household's day (`days.js`) and leaves the edge cases to the API's 400.
- Day keys `YYYY-MM-DD` both ways; `VDateInput` gives `Date` objects, converted without a time-zone shift.
- `SettingsView.vue` (267 lines) and `TodayView.vue` (229 lines) are already past VUE-1: the new parts are their own components, each view gains only a few lines.
- Profile updates go through the household store's `updateProfile`; texts in `ro` and `en` (VUE-5); 44px touch targets (VUE-6).
- No new dependency.

## Impact

- Code areas touched: new `AwayPeriodSettings.vue`, `TodayAway.vue` and a pure `awayPeriod.js` (checks, body, "I'm back" body, hint window); `SettingsView.vue`, `TodayView.vue`, the plan store (reload), the Vuetify plugin and `i18n/index.js` (locale), translation files; tests in `web/`.
- Blast radius: low to medium. Today's other states are unchanged when the plan has no `away`; the Vuetify locale wiring touches every Vuetify component's built-in texts.
- Increment budget: fits (about 250 production lines, about 9 files, no dependency).

## Split and placeholders

None needed.

## Follow-ups

- None new (`calendar-vacation`, `household-pause` and `member-preferences-form` already exist).

## Open questions

- None
