---
task: member-settings-ui
artifact: pr
branch: member-settings-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/32
---

# feat(web): member preferences in Settings

## Summary

A signed-in member sets, on the Settings page, their time budget per weekday (a day at 0 minutes is unavailable), the time of their daily digest and their language. The language is stored in the profile and applied at every sign-in, so it follows the member to every device. Closes TD-web-layout-shell-2.

## Changes

- API: `PATCH /api/me` accepts any non-empty subset of `timeBudget`, `locale` (`"ro"` | `"en"`) and `digestTime` (`"HH:MM"`, 00:00–23:59). An empty body or one with only unknown fields answers 400 `fields.body`. `PUT /api/me` takes an optional `{ locale }` and uses it only when the profile is created. Files: `api/src/validation/users.js`, `api/src/db/users.js`, `api/src/routes/me.js`.
- Profile: `digestTime` is stored and returned only when set. Nothing reads it until `daily-digest`.
- Form logic: `web/src/memberPreferences.js` is a pure helper (`toForm`, `setAvailable`, `checkForm`, `toBody`, `apiFieldErrors`) that applies the API's limits.
- Store: the household store keeps the profile's preferences, saves them with `updateProfile`, and forgets the loaded uid at sign-out so the next sign-in reloads the profile (`web/src/stores/household.js`).
- Settings page: one row per weekday, Monday first, each with an Available switch and the minutes (0–600, 30 when unset). Below them are the digest time (native `type="time"`, 08:00 when unset), one Save button, and loading and error states with a Retry button. The system status block stays below the form. 44px touch targets at 360px (`web/src/views/SettingsView.vue`, `pages/{ro,en}.json`).
- Language: `App.vue` applies the profile's language each time the profile loads. When signed in, `LanguageSwitcher.vue` also PATCHes `locale` and shows a message if the save fails. `auth.js` sends the UI language when the profile is first created.
- Tests: `web/vitest.config.js` raises the test timeout to 15s, because the first lazy import of a page can take longer than 5s.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks, with the emulators and both apps running:

1. Sign in, open Settings, switch Sunday off, set 07:30 and save, then reload. Sunday shows as unavailable and 07:30 is kept.
2. Choose EN, sign out, choose RO on the sign-in page, then sign in again as the same user in the same tab. The UI is in English.
3. At 360px the rows fit with no horizontal scroll, and the switches and minutes fields are at least 44px high.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 2 | approved |
| Tests | `test-report.md`, round 2 | pass |

Results: API 147 passed, web 188 passed; lint reports nothing; the build passes (only the existing chunk-size warning).

## Tech debt

- None introduced; closes TD-web-layout-shell-2.
- Review F1 is accepted as debt: `SettingsView.vue` is over the ~200-line page limit (VUE-1), and a later task should extract `MemberPreferencesForm.vue`.
- Budget overrun: about 444 changed lines of production code, against a budget of 300. The user decided on 2026-12-08 to keep the task whole (`dev-log.md`).

## Follow-ups

- daily-digest: reads `digestTime` and `locale`.
- member-preferences-form (proposed): extract the preferences form from `SettingsView.vue` (review F1).
