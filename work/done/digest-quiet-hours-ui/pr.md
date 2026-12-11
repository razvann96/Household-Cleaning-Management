---
task: digest-quiet-hours-ui
artifact: pr
branch: digest-quiet-hours-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/61
---

# feat(settings): set the digest time and quiet hours in Settings

## Summary

Settings → Notifications now has a "Daily digest" form, shown whenever the profile is loaded (also on devices without push), where a member sets the digest time and quiet hours and saves both with one `PATCH /api/me`. A non-blocking hint says when quiet hours delay the digest or stop it from being sent. The digest-time field leaves the preferences form. Resolves TD-daily-digest-ui-1.

## Changes

- `web/src/digestSchedule.js` (new): pure logic: `toScheduleForm` (08:00 and 22:00–07:00 defaults), `checkSchedule` (`HH:MM`, From ≠ To), `scheduleBody` (`quietHours` is `{ from, to }` or `null`), `scheduleFieldErrors` (API 400 fields) and `digestHint`, which follows the API's `inQuietHours` rule (From inclusive, To exclusive, windows past midnight).
- `web/src/components/DigestScheduleForm.vue` (new): time field, quiet-hours switch, From/To, hint, Save, "Saved" status and errors; filled once from the profile, so it keeps its edits when the preferences form saves.
- `web/src/components/DigestSettings.vue`: renders the form when `household.state === "loaded"`, outside the push-support check; the `TODO(TD-daily-digest-ui-1)` is removed.
- `web/src/memberPreferences.js`, `web/src/views/SettingsView.vue`: the digest time leaves the preferences form; its PATCH now sends only `timeBudget`.
- `web/src/stores/household.js`: `pickPreferences` keeps `quietHours`.
- `web/src/i18n/locales/pages/{ro,en}.json`: new `notifications.schedule.*` texts; the old `preferences.digestTime`, `digestHint` and `errors.digestTime` keys removed.
- Tests: new `digestSchedule.spec.js` and `DigestScheduleForm.spec.js`; `DigestSettings.spec.js`, `SettingsView.spec.js` and `memberPreferences.spec.js` updated (14 plan tests, T1–T14).
- Size: about 287 changed lines of production code in 6 code files plus 2 locale files; no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Result in task-testing: API 251 passed, web 409 passed; lint and build clean.

Manual checks (emulators seeded, API and web dev server running, signed in, Settings → Notifications):

- A fresh profile shows "Rezumatul zilnic" with 08:00 and quiet hours off; the preferences form has no time field. Turning quiet hours on shows From/To with 22:00 / 07:00.
- Hint: 08:00 with 22:00–09:00 → "arrives at 09:00"; 23:00 with 22:00–07:00 → no digest will be sent; 12:00 or 07:00 → no hint.
- Save 23:00 with 22:00–07:00: one PATCH `{"digestTime":"23:00","quietHours":{"from":"22:00","to":"07:00"}}`, "Salvat.", values back after a reload. With quiet hours off, the PATCH sends `quietHours: null`.
- From = To, or an empty digest time: an error on that field and no request.
- Unsaved edits in one form survive a save of the other form.
- In English, the labels and both hints are translated; at 360 px wide From and To sit side by side with no horizontal scroll.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None new. TD-daily-digest-ui-1 resolved. Optional review nits left as they are: F1 (`get(...).exists()` in `SettingsView.spec.js` is always true) and F2 (`wrapper.get("form")` relies on the preferences form coming first).

## Follow-ups

- None. KI-digest-quiet-hours-1 (a digest time in the evening part of a window past midnight never fires) stays open; the form only warns about it.
