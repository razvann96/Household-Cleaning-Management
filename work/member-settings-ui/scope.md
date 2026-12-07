---
task: member-settings-ui
artifact: scope
version: 1
status: confirmed
branch: member-settings-ui
roadmap_item: member-settings-ui
---

# Scope: Member preferences in Settings

## Goal

A signed-in member sets, on the Settings page, their time budget per weekday (with the days they are available), the time of their daily digest and their language; the language follows them to every device through the profile.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `PATCH /api/me` accepts any non-empty subset of `timeBudget`, `locale`, `digestTime` and changes only those | Given a profile with a budget, when only `{ locale: "en" }` is sent, then 200 returns `locale: "en"` and the budget unchanged; an empty body answers 400 `fields.body` |
| R2 | `locale` is `"ro"` or `"en"` | When `{ locale: "fr" }` is sent, then 400 with `fields.locale` and nothing is written |
| R3 | `digestTime` is a 24-hour `"HH:MM"` (00:00–23:59), stored and returned only when set | When `{ digestTime: "07:30" }` is sent, then `GET /api/me` returns it; `"7:30"` or `"24:00"` answers 400 `fields.digestTime` |
| R4 | Settings shows one row per weekday, Monday first: an Available switch and the minutes (0–600); an unset budget shows 30 on every day | Given a profile without a budget, when Settings opens, then seven rows show available with 30 minutes |
| R5 | Switching a day off sets it to 0 minutes and disables its field; a 0-minute day shows as unavailable | When Sunday is switched off and saved, then the PATCH sends `sun: 0` and Sunday reloads as unavailable |
| R6 | A digest time field (native `type="time"`) in the same form; unset shows 08:00 | When 07:30 is picked and saved, then the PATCH sends `digestTime: "07:30"` |
| R7 | One Save sends the whole budget and the digest time in one PATCH; the form checks the minutes like the API; a 400 shows the field errors, any failure keeps the entered values | When a day holds 700 and Save is pressed, then no request is sent and that field shows a translated error |
| R8 | After the profile loads, its language is applied (vue-i18n, `<html lang>`, the saved browser choice) | Given a profile with `locale: "en"` and a browser saved on `ro`, when the member signs in, then the UI is in English |
| R9 | When signed in, a language change (navigation switcher) also PATCHes `locale`; a failed save keeps the new UI language and shows a translated message | When EN is chosen while signed in, then `PATCH /api/me { locale: "en" }` is sent |
| R10 | On a newly created profile (PUT 201) whose browser language is not `ro`, the web app saves the browser language to the profile | Given the browser on `en` before the first sign-in, when the profile is created, then the profile's `locale` becomes `"en"` |
| R11 | Settings has loading and error (with Retry) states for the profile; the API status block stays below the preferences | When `GET /api/me` fails, then an error with Retry shows and no form |

## Out of scope

- Sending the digest, quiet hours, the notification cap, the digest channel (`daily-digest`).
- A separate "available days" field: availability is a budget of 0 minutes (no plan change).
- A per-week budget (the brief's "per zi sau săptămână"); only per weekday.
- Translated validation messages for the other forms (`validation-messages`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Available days derived from the budget (0 = off) | no new field; the plan already plans nothing on 0 | cannot keep a budget for a day while off | chosen |
| A separate `availableDays` field | budget kept when a day is off | two fields to keep consistent; the plan must read it | rejected |
| Profile language wins after sign-in; switcher saves to the profile | same language on every device; the server knows it (digest) | one extra PATCH per change | chosen (replaces D17's browser-only choice when signed in) |
| Browser choice wins, profile only mirrors | simpler | no cross-device language | rejected |
| Native `<input type="time">` for the digest time | the platform's mobile picker and locale format, no extra code | small screen-reader quirks in some browsers | chosen |
| Vuetify `v-time-picker` | consistent look, min/max | larger, a dial for one value | rejected |
| Digest time now, stored only | completes the brief's member preferences | nothing reads it until `daily-digest` | chosen |

Sources:

- https://www.mintlify.com/vuetifyjs/vuetify/components/time-picker
- https://formkit.com/inputs/time
- https://bugzilla.mozilla.org/show_bug.cgi?id=1802201
- https://developer.salesforce.com/docs/platform/lightning-component-reference/guide/lightning-time.html

## Constraints and assumptions

- `timeBudget` keys and range stay as in `daily-plan-api` (`sun`…`sat`, integers 0–600, written whole); unset means 30 a day.
- `digestTime` is a wall-clock time in the household's time zone, interpreted by `daily-digest`.
- Existing profiles keep `locale: "ro"`; no migration.
- The increment budget stays at 300 lines and 10 files (the user kept it).

## Impact

- Code areas touched: `api/src/validation/users.js`, `api/src/db/users.js` (`digestTime` in `toProfile`), `web/src/views/SettingsView.vue`, a new preferences form component, a profile store or the household store, `web/src/i18n/index.js`, `LanguageSwitcher.vue`, `stores/auth.js`, the settings locale files.
- Blast radius: medium; the language now also comes from the profile at every sign-in, and `PATCH /api/me` no longer requires `timeBudget`.
- Increment budget: fits, tightly (estimate 250–300 lines, about 9 files).

## Split and placeholders

If the plan goes over 300 lines, R8–R10 (language in the profile) split off to `profile-language`; the switcher then stays browser-only (D17) until it lands. No placeholder otherwise; closes TD-web-layout-shell-2.

## Follow-ups

- daily-digest: reads `digestTime` and `locale` (already on the roadmap).

## Open questions

- None
