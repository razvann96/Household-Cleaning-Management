---
task: vacation-mode-ui
artifact: pr
branch: vacation-mode-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/51
---

# feat(web): set the away period in Settings and end it from Today

## Summary

A member can now set, change or clear their away period in Settings. Until now this was only possible through `PATCH /api/me`. On an away day, Today says that the member is away and until when, and an "I'm back" button ends the period early. "I'm back" keeps the return spread from `vacation-mode`, so the missed chores do not all arrive at once. The Vuetify date picker follows the app language (Romanian or English). The API does not change.

## Changes

- New `web/src/awayPeriod.js` with the pure rules. It converts between day keys and `Date` without a time-zone shift. It checks the range with the API's limits (complete, at most 90 days, not ended before yesterday, starting at most 365 days ahead, on the UTC day as in D135). It also builds the save body and the "I'm back" body (`to` = yesterday, or `away: null` when the period starts today), and it computes the return-spread window and the period status.
- `web/src/stores/household.js`: the profile keeps `away` from `GET`/`PATCH /me`, and a cleared period drops out.
- `web/src/plugins/vuetify.js` and `web/src/main.js`: Vuetify's built-in texts and date locale now come from vue-i18n (its adapter, with Vuetify's `ro`/`en` messages), so the picker's month and weekday names and its first weekday follow a language switch.
- New `web/src/components/AwayPeriodSettings.vue`, shown in `SettingsView.vue`: the saved period with its status (upcoming, ongoing, ended), a `v-date-input` with `multiple="range"`, Save, Clear, and a hint while the return spread runs. Client-side errors and a 400 `fields.away` appear under the field, and other failures appear as an alert with the reason. A second press while a request runs sends nothing.
- New `web/src/components/TodayAway.vue`, shown in `TodayView.vue` before the empty state: "You are away until <to>…" and "I'm back", which then reloads the plan.
- Texts in `web/src/i18n/locales/away/{ro,en}.json`.
- Tests: `awayPeriod.spec.js` (T1–T3), `household.spec.js` (T4), `AwayPeriodSettings.spec.js` (T5–T10), `TodayView.spec.js` (T11–T13), `vuetify.spec.js` (T14), and one added assertion in `SettingsView.spec.js`.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks, run against the emulators with seeded data (`start` in `AGENTS.md`):

- Settings → "Absență" / "Away": pick a range in the picker and press Save. One `PATCH /api/me` is sent with the day keys, and "Saved" and the period with its status are shown. After a reload, the range is still highlighted.
- Type a 91-day range, an ended range, or one starting more than a year ahead. Each shows its error under the field, and no request is sent.
- Save a period that ended yesterday: the return-spread hint is shown, but not for a future period. Clear sends `away: null` and empties the section.
- Set a period that includes today, then open Today. The away message and "I'm back" are shown with no chore rows. "I'm back" sends `to` = yesterday (`away: null` if the period started today) and reloads the plan.
- Switch the language and open the picker: month names, weekday names and the first weekday change (Monday in Romanian, Sunday in English). At 360 px there is no horizontal scroll.
- Known limitations: you can pick a one-day period only by typing it (`D - D`). After a successful save, a range refused by the web shows its error next to the old "Saved".

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- None new (`calendar-vacation`, `household-pause` and `member-preferences-form` already exist).
