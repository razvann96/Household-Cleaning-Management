---
task: digest-quiet-hours-ui
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: digest-quiet-hours-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `digestSchedule.js`"

- Commit: `e23eb04` feat(settings): add the digest schedule form logic
- Changes: `web/src/digestSchedule.js`: new pure module: `toScheduleForm`, `checkSchedule`, `scheduleBody`, `scheduleFieldErrors`, `digestHint`, `ERROR`, `HINT`
- Decisions: `checkSchedule` reports `quietHours: same` only when From is a valid time (an equal pair of invalid values already has field errors); `HINT` is exported so the tests compare keys, not text
- Tests: T1 defaults and saved values; T2 bad digest time and From, From = To, From/To ignored while off; T3 body on/off and field-error mapping (`null` for other fields); T4 the hint: later 09:00, never (23:00 in 22:00–07:00), To exclusive (07:00 → none), From inclusive (22:00 in 22:00–23:00 → later), off → none
- Review focus: `digestHint` against `inQuietHours` / `isDigestDue` in `api/src/digest/digest.js:27-52` (string comparison of `HH:MM`, From inclusive, To exclusive)
- Deviation from the plan: none

## Increment 2: plan steps "2. `DigestScheduleForm.vue`", "5. Store", and the new keys of "6. Locale files"

- Commit: `a9e603f` feat(settings): add the digest time and quiet hours form
- Changes: `web/src/components/DigestScheduleForm.vue`: new form (time field, quiet-hours switch, From/To, `quiet-error`, hint, Save, `digest-saved`, `digest-failure`); `web/src/stores/household.js`: `pickPreferences` keeps `quietHours`, `profile` comment; `web/src/i18n/locales/pages/{en,ro}.json`: `notifications.schedule.*` keys from the plan's table
- Decisions: the `<form>` has `data-testid="digest-schedule"` so the section and page tests can find it; the time field keeps `data-testid="digest-time"` (the old one leaves in increment 4); From/To share a row through a scoped `.time-field { flex: 1 1 9rem }` and wrap on narrow screens (VUE-6); Save also has `:disabled="pending"`, as in `AwayPeriodSettings.vue`
- Tests: T5 starts from saved values, switch hides From/To and shows the saved ones again; T6 one `PATCH /me` with both values, `household.profile.quietHours` set, Saved shown, switch off sends `null` and the profile drops `quietHours`; T7 empty digest time and From = To: no request, errors on `digest-time` and `quiet-error`; T8 400 `fields.quietHours` → `quiet-error` with From kept, 500 → `digest-failure` with the server reason; T9 hint later → never → none, and Save still sends with the "never" values
- Review focus: the form is filled once in `setup` with no watch on the profile (R10); the save path mirrors `SettingsView.save` (pending guard, values kept on failure)
- Deviation from the plan: order only. The store change (step 5) and the new locale keys (step 6) are in this commit, because T6 checks `profile.quietHours` and the tests compare against the English text; the removal of the old keys is in increment 4 with the field it served. Impact: none on the result

## Increment 3: plan step "3. `DigestSettings.vue`"

- Commit: `a84c548` feat(settings): show the digest schedule in the notifications section
- Changes: `web/src/components/DigestSettings.vue`: imports the store and the form, renders `<DigestScheduleForm v-if="household.state === 'loaded'" class="mt-4" />` outside `<template v-if="checked">`; the `TODO(TD-daily-digest-ui-1)` is removed
- Decisions: none
- Tests: T10 the form shows with push unsupported and with the switch off when the profile is loaded, and is hidden in `loading` and `error`; `mountSection` gains a Pinia store in a given state (default `idle`, so the four existing tests behave as before)
- Review focus: the form does not wait for the push check (`checked`), so it shows on devices without push (R1)
- Deviation from the plan: none

## Increment 4: plan step "4. Preferences form" and the removals of "6. Locale files"

- Commit: `64c9ac3` refactor(settings): move the digest time out of the preferences form
- Changes: `web/src/memberPreferences.js`: drops `DEFAULT_DIGEST_TIME`, `DIGEST_TIME`, `ERROR.digestTime` and the digest parts of `toForm`, `checkForm`, `toBody`, `apiFieldErrors`; comments updated; `web/src/views/SettingsView.vue`: the digest-time field and its mention in the `errors` comment removed; `web/src/i18n/locales/pages/{en,ro}.json`: `preferences.digestTime`, `digestHint`, `errors.digestTime` removed
- Decisions: none
- Tests: T13 the digest-time assertions leave the `toForm`, `checkForm` and `toBody` tests (`toBody` now equals `{ timeBudget }`); T12 the save test checks there is no `digest-time` inside the `preferences` section and the PATCH body is `{ timeBudget }` only; the API field-error test uses `fields.timeBudget` → `budget-error` (the digest case is T8); T11 (new) edits in the digest form survive a preferences save, and unsaved minutes survive a digest save
- Review focus: T12 follows the critique's suggestion: the old `setValue` calls on `digest-time` were removed rather than left to hit the new form's field
- Deviation from the plan: none. `@/push.js` was not mocked in `SettingsView.spec.js` (critique suggestion): the real `pushRegistration` returns quickly in jsdom, as before

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 251 passed, 0 failed; web 409 passed (55 files), 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built; only the existing chunk-size warning |

Size: production code about 287 changed lines (`DigestScheduleForm.vue` 142, `digestSchedule.js` 89, `memberPreferences.js` 26, `household.js` 12, `SettingsView.vue` 12, `DigestSettings.vue` 6) in 6 code files plus 2 locale files; no new dependency. Above the plan's estimate of about 240 (the component is 142 lines, not 120), still under the 300-line budget.

## Notes for testing

- Start the emulators, API and web app (`start` in `AGENTS.md`), sign in, open Settings → Notifications: the "Daily digest" form shows under the device switch, also in a browser without push.
- Hint cases: digest 08:00 with quiet 22:00–09:00 → "arrives at 09:00"; digest 23:00 with quiet 22:00–07:00 → "no digest will be sent"; digest 12:00 → no hint.
- After a save, reload the page: the values come back from the profile; turning quiet hours off and saving sends `quietHours: null`.
- The browser's native time input may show 12-hour format depending on the locale; the value sent is always `HH:MM`.
