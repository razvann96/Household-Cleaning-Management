---
task: digest-quiet-hours-ui
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Digest time and quiet hours in Settings

## Summary

A new `DigestScheduleForm.vue`, shown inside the Notifications section whenever the profile is loaded, edits `digestTime` and `quietHours` and saves both with one `PATCH /api/me`. Its pure logic (form from profile, checks, body, API field errors, overlap hint) lives in a new `web/src/digestSchedule.js`. The digest-time field leaves the preferences form, and the store starts keeping `quietHours`. Resolves TD-daily-digest-ui-1.

## Context

- `api/src/validation/users.js:68` `checkQuietHours`: `{ from, to }`, both `HH:MM`, `from !== to`, or `null`; `checkDigestTime`: `HH:MM`.
- `api/src/digest/digest.js:38` `inQuietHours` / `isDigestDue`: from inclusive, to exclusive, `from > to` crosses midnight; due only outside quiet hours, so the digest waits until `to`, and a digest time in the evening part of a window past midnight never fires (KI-digest-quiet-hours-1).
- `api/src/db/users.js:48`: the PATCH answer includes `quietHours` when set.
- `web/src/stores/household.js` `pickPreferences` drops `quietHours` today; `updateProfile` replaces `profile` and leaves `state` alone.
- `web/src/views/SettingsView.vue:185` the digest-time `v-text-field type="time"`; the preferences form refills only on `state === "loaded"` and after its own save (R10 already holds for it).
- `web/src/components/DigestSettings.vue`: the device switch; its content sits in `<template v-if="checked">`; the `TODO(TD-daily-digest-ui-1)` at the end.
- `web/src/components/AwayPeriodSettings.vue`: the pattern for an own-Save section (pending guard, `saved`, `failure` with `reasonOf`).
- `web/src/memberPreferences.js`: holds `DEFAULT_DIGEST_TIME`, the `HH:MM` regex and the digest-time parts to remove.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/digestSchedule.js` | create | pure logic: `toScheduleForm`, `checkSchedule`, `scheduleBody`, `scheduleFieldErrors`, `digestHint` (JS-8) |
| 2 | `web/src/components/DigestScheduleForm.vue` | create | the form: time field, quiet-hours switch, From/To, hint, Save, status, errors (VUE-1: keeps `DigestSettings.vue` small) |
| 3 | `web/src/components/DigestSettings.vue` | modify | renders the form when `household.state === "loaded"`; removes the `TODO` |
| 4 | `web/src/memberPreferences.js` | modify | drops `digestTime` from `toForm`, `checkForm`, `toBody`, `apiFieldErrors`, `ERROR` (R8) |
| 5 | `web/src/views/SettingsView.vue` | modify | removes the digest-time field; `errors` comment (R8) |
| 6 | `web/src/stores/household.js` | modify | `pickPreferences` keeps `quietHours`; `profile` comment |
| 7 | `web/src/i18n/locales/pages/en.json` | modify | new `notifications.schedule.*` keys; removes `preferences.digestTime`, `digestHint`, `errors.digestTime` |
| 8 | `web/src/i18n/locales/pages/ro.json` | modify | the same keys in Romanian (R9) |

Tests: new `web/src/__tests__/digestSchedule.spec.js`, new `web/src/components/__tests__/DigestScheduleForm.spec.js`; modified `DigestSettings.spec.js`, `memberPreferences.spec.js`, `SettingsView.spec.js`.

## Steps

### Step 1. `digestSchedule.js`

Constants: `DEFAULT_DIGEST_TIME = "08:00"`, `DEFAULT_QUIET = { from: "22:00", to: "07:00" }`, `TIME = /^([01]\d|2[0-3]):[0-5]\d$/` (moved from `memberPreferences.js`, same as the API), `ERROR = { time, same, quietHours }` → keys under `pages.settings.notifications.schedule.errors`.

- `toScheduleForm(profile)` → `{ digestTime, quiet, from, to }`: `digestTime` is the saved one or 08:00; `quiet` is `!!profile?.quietHours`; `from`/`to` are the saved ones or the defaults. `from`/`to` stay in the form while the switch is off, so turning it on again shows them (R3).
- `checkSchedule(form)` → `{ digestTime?, from?, to?, quietHours? }` of keys: `ERROR.time` on each non-`HH:MM` field (From/To only when `quiet`); `quietHours: ERROR.same` when both are valid and equal (R5).
- `scheduleBody(form)` → `{ digestTime, quietHours: quiet ? { from, to } : null }` (R4).
- `scheduleFieldErrors(fields)` → `{ digestTime: ERROR.time }` and/or `{ quietHours: ERROR.quietHours }`, or `null` when neither is named (R6; same shape as `apiFieldErrors`).
- `digestHint(form)` (R7): mirrors `inQuietHours` in `api/src/digest/digest.js`:

```javascript
// What quiet hours do to the digest, as the API's isDigestDue applies them: null outside them,
// "later" (sent when they end, at `to`) or "never" (the evening part of a window past midnight:
// held back until midnight, then a new day starts; KI-digest-quiet-hours-1). Not blocking.
export function digestHint({ digestTime, quiet, from, to }) {
  if (!quiet || ![digestTime, from, to].every(isTime) || from === to) {
    return null;
  }
  const inside =
    from < to
      ? digestTime >= from && digestTime < to
      : digestTime >= from || digestTime < to;
  if (!inside) {
    return null;
  }
  return from > to && digestTime >= from
    ? { key: HINT.never }
    : { key: HINT.later, time: to };
}
```

(`isTime`: a string that matches `TIME`; `HINT = { later, never }` holds the keys `schedule.hintLater` / `schedule.hintNever`.)

### Step 2. `DigestScheduleForm.vue`

- `form = ref(toScheduleForm(household.profile))` once in `setup`: the parent mounts it only with a loaded profile, a reload unmounts and remounts it, and it never watches `household.profile`, so saves of preferences, language, theme or away keep unsaved edits (R10). After its own save it refills from the answer.
- `errors = ref({})`, `failure = ref(null)` (a reason key), `pending`, `saved`; `hint = computed(() => digestHint(form.value))`.
- `save()`: same shape as `SettingsView.save` (pending guard; reset `saved`/`failure`; `checkSchedule`; on errors return). Then `form.value = toScheduleForm(await household.updateProfile(scheduleBody(form.value)))`, `saved = true`; on a failure `scheduleFieldErrors(error?.fields)` or else `failure = reasonOf(error)`; the values stay (R6).
- Template (`<form novalidate @submit.prevent="save">`, VUE-6, VUE-5):
  - `h3`-sized subtitle `schedule.title`; `v-text-field type="time"` `digest-time` with label `schedule.digestTime`, persistent hint `schedule.digestHint`, `:error-messages`.
  - `v-switch` `quiet-switch`, label `schedule.quietHours`, `min-height="44"`, `hide-details`.
  - when `form.quiet`: a `d-flex flex-wrap ga-4` row with `v-text-field type="time"` `quiet-from` / `quiet-to` (labels `schedule.from` / `schedule.to`, each with its own `:error-messages`), then `<p class="text-error" data-testid="quiet-error">` for `errors.quietHours` (From equal to To, or the API's `fields.quietHours`).
  - `<p v-if="hint" class="text-medium-emphasis" data-testid="digest-hint">` with `t(hint.key, { time: hint.time })`.
  - Save `v-btn type="submit"` `digest-save`, `:loading`/`:disabled="pending"`; `<p role="status" data-testid="digest-saved">`; `v-alert` `digest-failure` with `schedule.saveError` + `t(failure)`.
- Editing a field does not clear its error (as the preferences form); expected about 120 lines.

### Step 3. `DigestSettings.vue`

Import `useHouseholdStore` and `DigestScheduleForm`; replace the `TODO` comment with `<DigestScheduleForm v-if="household.state === 'loaded'" class="mt-4" />`, outside `<template v-if="checked">`, so the form shows with or without push support and whatever the switch (R1).

### Step 4. Preferences form (R8)

- `memberPreferences.js`: remove `DEFAULT_DIGEST_TIME`, `DIGEST_TIME`, `"digestTime"` from `ERROR`, `digestTime` from `toForm`'s result, the check in `checkForm`, `digestTime` from `toBody` (returns `{ timeBudget }`) and from `apiFieldErrors`; update the comments.
- `SettingsView.vue`: delete the `v-text-field` `digest-time` block (11 lines) and `"digestTime"` from the `errors` comment.

### Step 5. Store

`pickPreferences({ …, quietHours, … })` adds `...(quietHours && { quietHours })` (a cleared window is absent from the answer, like `away`); the `profile` comment lists `quietHours?`.

### Step 6. Locale files (R9)

Under `pages.settings.notifications.schedule`, in both files:

| Key | en | ro |
| --- | --- | --- |
| title | Daily digest | Rezumatul zilnic |
| digestTime | Digest time | Ora rezumatului |
| digestHint | When you get the summary of the day's chores. | Când primești rezumatul treburilor zilei. |
| quietHours | Quiet hours | Ore de liniște |
| from / to | From / To | De la / Până la |
| hintLater | Quiet hours hold the digest back: it arrives at {time}. | Orele de liniște amână rezumatul: sosește la {time}. |
| hintNever | The digest time falls in quiet hours that last past midnight, so no digest will be sent. Pick a time outside them. | Ora rezumatului cade în orele de liniște de după miezul nopții, așa că nu se trimite niciun rezumat. Alege o oră în afara lor. |
| save / saved | Save / Saved. | Salvează / Salvat. (copy the preferences wording) |
| saveError | Your digest settings could not be saved. | Setările rezumatului nu au putut fi salvate. |
| errors.time | Give a time as HH:MM. | (move the existing `preferences.errors.digestTime` text) |
| errors.same | From and To must differ. | „De la” și „Până la” trebuie să difere. |
| errors.quietHours | The quiet hours are not valid. Check From and To. | Orele de liniște nu sunt valide. Verifică „De la” și „Până la”. |

Remove `preferences.digestTime`, `preferences.digestHint`, `preferences.errors.digestTime` from both files.

## Interfaces and data

- UI: Settings → Notifications gains the "Daily digest" form below the device switch; the preferences form loses the time field.
- API: unchanged; `PATCH /api/me` with `{ digestTime, quietHours }` (`{ from, to }` or `null`); the preferences form sends `{ timeBudget }` only.
- Store: `profile` gains `quietHours?` (`{ from, to }`). No new dependency, no configuration.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `__tests__/digestSchedule.spec.js` | `toScheduleForm`: empty profile → 08:00, off, 22:00/07:00; saved → saved values, on | R2, R3 | new |
| T2 | same | `checkSchedule`: "7:30" digest and bad From → `time` errors; From = To → `quietHours: same`; bad From/To ignored when off | R5 | new |
| T3 | same | `scheduleBody` on → `{ from, to }`, off → `null`; `scheduleFieldErrors` maps both fields, `null` for others | R4, R6 | new |
| T4 | same | `digestHint`: 08:00 in 22:00–09:00 → later 09:00; 23:00 in 22:00–07:00 → never; 07:00 (= To) → null; 22:00 (= From, not past midnight 22:00–23:00) → later 23:00; off → null | R7 | new |
| T5 | `components/__tests__/DigestScheduleForm.spec.js` | starts from a profile with quietHours; switch off hides From/To; on shows them again | R2, R3 | new |
| T6 | same | Save: one `patch("/me", { digestTime, quietHours })` (mock answers with `quietHours`), `household.profile.quietHours` set, `digest-saved` shown; switch off sends `quietHours: null` | R4 | new |
| T7 | same | From = To and a bad time: no `patch`, errors on `quiet-error` / `digest-time` | R5 | new |
| T8 | same | 400 `fields.quietHours` → `quiet-error`, values kept; 500 → `digest-failure` with the server reason | R6 | new |
| T9 | same | the hint follows edits (later → never → gone) and Save still sends | R7 | new |
| T10 | `components/__tests__/DigestSettings.spec.js` | form shown with push unsupported and with the switch off when `state` is loaded; hidden when loading or error | R1 | new; `mountSection` gains a Pinia store with a given state (existing tests use `idle`) |
| T11 | `views/__tests__/SettingsView.spec.js` | edits in the digest form survive a preferences save, and unsaved minutes survive a digest save | R10 | new |
| T12 | `views/__tests__/SettingsView.spec.js` | the save test: no `digest-time` in the preferences form, PATCH body `{ timeBudget }` only; the "API's digestTime error" test uses `fields.timeBudget` → `budget-error` (the digest case moves to T8) | R8 | existing, changed (TEST-7: R8 changes the requirement) |
| T13 | `__tests__/memberPreferences.spec.js` | the digest-time assertions removed from the `toForm`, `checkForm` and `toBody` tests | R8 | existing, changed (TEST-7) |
| T14 | `i18n/__tests__/locales.spec.js` | same keys in both languages | R9 | existing |

Commands: `npm --prefix web run test:unit -- --run`, then the full test and lint commands from `AGENTS.md`; `npm --prefix web run build`. The API is unchanged, but `test` runs both parts.

## Placeholders and tech debt

None. TD-daily-digest-ui-1 is resolved (the `TODO` removed). `SettingsView.vue` loses about 12 lines (TD-member-settings-ui-F1 stays open, smaller).

## Size

- Production code: about 75 (`digestSchedule.js`) + 120 (`DigestScheduleForm.vue`) + 6 (`DigestSettings.vue`) − 25 (`memberPreferences.js`) − 12 (`SettingsView.vue`) + 2 (store) ≈ 240 changed lines in 6 code files, plus about 40 lines in 2 locale files; new runtime dependencies: none
- Increment budget: fits (8 files, under 300 lines)

## Risks

- Hint drifts from the API rule: `digestHint` copies `inQuietHours`' comparison and cites it; T4 covers both boundaries.
- `v-text-field type="time"` returns `""` while incomplete in some browsers: `checkSchedule` refuses it (R5), `digestHint` returns `null`.
- `DigestSettings.spec.js` now needs Pinia: with state `idle` the form is not mounted, so the existing tests keep their behavior.

## Changes since the previous version

-
