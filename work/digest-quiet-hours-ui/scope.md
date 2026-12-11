---
task: digest-quiet-hours-ui
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: digest-quiet-hours-ui
roadmap_item: digest-quiet-hours-ui
---

# Scope: Digest time and quiet hours in Settings

## Goal

A member sets the daily digest's time and quiet hours in Settings → Notifications, with a hint when the two collide. The API already stores both (digest-quiet-hours). Resolves TD-daily-digest-ui-1.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The Notifications section shows a digest form whenever the profile is loaded | Given a loaded profile, when Settings opens, then the digest time and quiet-hours controls show, with or without push support and whether the device switch is on or off; while the profile is loading or failed to load, they are hidden. |
| R2 | The form starts from the saved profile | Given a profile with `digestTime` and `quietHours`, then the time field shows `digestTime` (08:00 when unset) and the quiet-hours switch is on with From/To set exactly when `quietHours` is set. |
| R3 | Turning quiet hours on shows From/To; turning them off hides them | Given the switch is off, when it is turned on, then From/To show with 22:00 and 07:00 (or the saved values); when it is turned off, they hide. |
| R4 | Save sends one PATCH with both values | Given valid values, when the member taps the section's Save, then one `PATCH /api/me` sends `{ digestTime, quietHours }` (`quietHours` is `{ from, to }`, or `null` when the switch is off), the store's profile is updated and a "Saved" status shows. |
| R5 | Invalid values are refused before sending | Given a digest time, From or To that is not `HH:MM`, or From equal to To, when the member saves, then a translated error shows on that field and no request is sent. |
| R6 | API failures stay on the form | Given a 400 with `fields.digestTime`, the error shows on the time field; with `fields.quietHours`, it shows under From/To; given any other failure, a translated general message shows; the entered values are kept either way. |
| R7 | A non-blocking hint follows the form's current values when the digest time falls inside quiet hours | Given digest 08:00 and quiet 22:00–09:00, the hint says the digest arrives at 09:00; given digest 23:00 and quiet 22:00–07:00 (the evening part of a window past midnight), it says no digest will be sent; outside quiet hours, no hint; Save still works. |
| R8 | The preferences form no longer holds the digest time | Given Settings, then the preferences form has no digest-time field and its PATCH sends only `timeBudget`. |
| R9 | All new text is in Romanian and English | Every new label, hint and message exists in both locale files. |
| R10 | The two forms stay independent | Given unsaved edits in one form (preferences or digest), when the other form is saved, then the edits stay. |

## Out of scope

- Moving the device switch, or changing the subscription flow (daily-digest-ui).
- An API check of `digestTime` against `quietHours` (the user's earlier choice: shape only); the API's hold-back rule stays as it is (KI-digest-quiet-hours-1 stays open; the hint only tells the member).
- Blocking the never-sent case (digest time in the evening part of a window past midnight): the user chose a hint only.
- Saving on each change (rejected below), a time zone picker (times are in the household's time zone).
- Other debt in `SettingsView.vue` beyond removing the digest-time field.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Show the fields whenever the profile is loaded | can be set before any device is subscribed; matches Appearance and Away | shown on devices without push | chosen (user's choice) |
| Show only while the device switch is on | less on screen | no way to set them from a device without push | rejected |
| Own Save button, one PATCH | same pattern as the preferences form; one validated request | one more tap | chosen (user's choice) |
| Save on each change | fewer taps | partial states (only From set) to validate and report | rejected |
| Switch plus From/To, default 22:00–07:00 | clear on/off; off sends `null` | a few more lines | chosen (user's choice) |
| Two optional fields, both empty means none | fewer controls | "only one filled" error state | rejected |
| Non-blocking hint on overlap | tells the member about a skipped digest (KI-digest-quiet-hours-1) | a small pure function | chosen (user's choice) |
| No hint / blocking error | smaller / stricter | the skip goes unnoticed / stricter than the API | rejected |
| Native `type="time"` in `v-text-field` (as today) | already used; no new component | look depends on the browser | chosen |
| Vuetify `VTimePicker` or a third-party picker | uniform look | larger UI; a lab component or a new dependency | rejected |

Sources:

- `work/done/digest-quiet-hours/scope.md` (rule: From inclusive, To exclusive, From > To crosses midnight; the digest is held back to To)
- `api/src/digest/digest.js:38` (`isDigestDue`), `api/src/validation/users.js:68` (`quietHours` shape)
- `web/src/views/SettingsView.vue:185` (the current digest-time field, `v-text-field type="time"`)
- https://www.mintlify.com/vuetifyjs/vuetify/components/time-picker (Vuetify `VTimePicker`)
- https://www.npmjs.com/package/vuetify-time-select (third-party alternative)

## Constraints and assumptions

- Times are wall-clock in the current household's time zone; `quietHours` follows the API's shape `{ from, to }` or `null`.
- Vuetify, vue-i18n and the existing `updateProfile` in the household store are used; `pickPreferences` keeps `quietHours`. No new dependency.
- The pure logic (form from profile, checks, body, overlap hint) lives in a helper module and is unit-tested; the existing `memberPreferences.js` loses its digest-time parts.

## Impact

- Code areas touched: `web/src/components/DigestSettings.vue` (includes the form, drops the TODO), a new `web/src/components/DigestScheduleForm.vue` (VUE-1: `DigestSettings.vue` would pass about 200 lines), a new helper (for example `web/src/digestSchedule.js`), `web/src/memberPreferences.js`, `web/src/views/SettingsView.vue`, `web/src/stores/household.js`, the two `pages` locale files.
- Blast radius: low; it touches only the Settings page, with no API or service-worker change.
- Increment budget: fits (about 170–220 lines, 8 files, no dependency).

## Split and placeholders

Not needed.

## Follow-ups

- None new.

## Open questions

- None
