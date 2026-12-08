---
task: member-settings-ui
artifact: dev-log
plan_version: 2
round: 2
status: done
---

# Development log: member-settings-ui

One entry per increment, in commit order. The steps were committed in an earlier session; this log was written afterwards from the commits and the checks below were run again on `15fcbe2`.

## Increment 1: plan step "1. API validation"

- Commit: `7441bf7` feat(api): accept locale and digestTime in profile patches
- Changes: `api/src/validation/users.js`: `checkDigestTime` (type check before the pattern, SEC-9); `parsePatchMeBody` takes any non-empty subset through `collect`; `parsePutMeBody` returns a supported `locale` or `undefined`
- Decisions: none
- Tests: T1 (locale only keeps the budget; only unknown fields → 400 `fields.body`), T2 (`fr` → 400, document unchanged), T3 (`07:30` stored and read back; `7:30`, `24:00`, `730` → 400); T5 existing tests pass
- Review focus: the empty-subset check runs only when `collect` returned a value, so field errors win over `fields.body`; `null` reaches the checks and is an error
- Deviation from the plan: none

## Increment 2: plan steps "2. Storage" and "3. Route"

- Commit: `0c02333` feat(api): store digestTime and take the UI language for a new profile
- Changes: `api/src/db/users.js`: `toProfile` picks `digestTime`; `upsertProfile` uses `locale ?? DEFAULT_LOCALE` on create only; `api/src/routes/me.js`: PUT passes `parsePutMeBody(req.body)`, comment updated
- Decisions: steps 2 and 3 in one commit, as the route test (T4) needs both
- Tests: T4 (first PUT `en` → 201 `en`; later PUT `ro` keeps `en`; first PUT `fr` → `ro`)
- Review focus: SEC-2: `...req.user` comes before `locale`, and only `locale` is read from the body; the refresh branch never writes `locale`
- Deviation from the plan: none

## Increment 3: plan step "4. Pure helper"

- Commit: `e074a35` feat(web): add the member preferences form logic
- Changes: `web/src/memberPreferences.js`: `DAYS`, `ERROR`, `toForm`, `setAvailable`, `checkForm`, `toBody`, `apiFieldErrors`
- Decisions: `setAvailable(day, on)` takes the day object (not its name), so it stays pure
- Tests: T6 (`toForm` defaults and 0-minute day; `setAvailable` off/on), T7 (`checkForm` 700 and `7:30`; `toBody` seven `sun…sat` keys, `sun: 0`, digest time)
- Review focus: `validMinutes` refuses empty text before `Number("")` turns it into 0; the digest pattern is a copy of the API's
- Deviation from the plan: `checkForm` returns the errors object itself, not `{ errors }`; impact: none, one caller

## Increment 4: plan step "5. Household store"

- Commit: `0f984da` feat(web): keep and save the member's preferences in the household store
- Changes: `web/src/stores/household.js`: `pickPreferences`, `profile`, set before `state = "loaded"` and cleared on error; `updateProfile`; `forget`
- Decisions: none
- Tests: T11 (load keeps the preferences; `updateProfile` replaces them; a rejected PATCH keeps them and `state` stays `loaded`; after `forget()` the same uid calls `GET /me` again)
- Review focus: `updateProfile` never touches `state` (D84 gate and R8 watch)
- Deviation from the plan: none

## Increment 5: plan steps "6. Settings page" and "10. Translations"

- Commit: `1eb9d7a` feat(web): edit the weekday time budget and digest time in settings
- Changes: `web/src/views/SettingsView.vue`: preferences section (loading, error with Retry, form), scoped grid CSS for 360 px, TODO(TD-web-layout-shell-2) removed; `web/src/i18n/locales/pages/{ro,en}.json`: `pages.settings.preferences.*`
- Decisions: `novalidate` on the form, so `checkForm` gives the translated errors, not the browser's; two extra keys, `availableOn` and `minutesLabel`, give each switch and field an `aria-label` with the day; `save()` returns while `pending`, as Enter in a field can submit again
- Tests: T8 (seven rows at 30; Sunday off and 07:30 → one PATCH with `sun: 0`), T9 (700 → no request, field error; 400 `fields.digestTime` → field error, values kept), T10 (store `error` → error, Retry, no form; Retry → `GET /me`; status block after preferences); key parity by `locales.spec.js`
- Review focus: the form is filled by a watch on `household.state` only, so a switcher PATCH does not reset unsaved edits; the form after save is rebuilt from the answer
- Deviation from the plan: none

## Increment 6: plan step "7. Profile language at every sign-in"

- Commit: `9a4f554` feat(web): apply the profile's language at every sign-in
- Changes: `web/src/App.vue`: sync `uid` watch calls `household.forget()` on sign-out; the existing `household.state` watch applies `profile.locale` on `loaded`
- Decisions: the `uid` watch sits next to the `state` watch with one comment for both (critique suggestion)
- Tests: T12 (saved `ro`, profile `en` → English nav, `<html lang>` and saved choice `en`), T16 (same uid: sign out, choose RO, sign in again → English, `GET /me` twice)
- Review focus: `flush: "sync"` and no `immediate`; `setLocale` only when the code differs
- Deviation from the plan: none

## Increment 7: plan step "8. Switcher"

- Commit: `10ac866` feat(web): save the chosen language to the profile when signed in
- Changes: `web/src/components/LanguageSwitcher.vue`: `choose` returns on the current code, PATCHes `locale` when signed in with the profile loaded, `v-snackbar` on failure; `web/vitest.config.js`: `testTimeout` 15 s
- Decisions: the test timeout was raised because the first lazy import of a page with its Vuetify components can pass 5 s on a busy machine (test tooling, not production code)
- Tests: T13 (EN → `PATCH /me { locale: "en" }`; rejected PATCH keeps EN and shows the message; signed out → no request); T15 (App switch test mocks `patch`)
- Review focus: the PATCH is in the click handler, not a watch, so R8 never sends one. Accepted risk (plan): two quick clicks can come back out of order; the next load applies the server's value. Between `signInWithPopup` and the guard's reload `household.state` is still `loaded` from the last session, but neither the switcher nor Settings is reachable then (critique suggestion)
- Deviation from the plan: `vitest.config.js` was not in the plan; impact: tests only

## Increment 8: plan step "9. Sign-in"

- Commit: `15fcbe2` feat(web): send the UI language when the profile is created at sign-in
- Changes: `web/src/stores/auth.js`: `put("/me", { locale: document.documentElement.lang })` with the comment naming its two writers
- Decisions: none
- Tests: T14 (`signIn` sends `put("/me", { locale })`); `SignInView.spec.js` expectation updated the same way
- Review focus: the compensating sign-out is unchanged
- Deviation from the plan: none

## Increment 9: test report round 1, finding X1

- Commit: `539691f` fix(web): give the budget switches and minutes fields 44px touch targets
- Changes: `web/src/views/SettingsView.vue`: the Available switches and the minutes fields use `density="comfortable"` instead of `"compact"`
- Decisions: `comfortable`, not the default density: Vuetify sets `--v-input-control-height` to 48px (default 56px, compact 40px), and both the switch's selection control and the field take that height, so 48px meets VUE-6 with the tightest rows
- Tests: none added; jsdom applies no CSS, so the height can only be measured in a browser (test report manual check 3). Web tests 188 passed
- Review focus: the 360px rows still fit (the switch row and the stacked field grow by 8px each)
- Deviation from the plan: none

## Budget deviation

- What: production code is about 444 changed lines (about 372 without comments and blank lines) in 9 code files plus 2 translation files, over the 300-line budget and the plan's ~270 estimate.
- Why: `SettingsView.vue` alone is ~200 lines (Vuetify template wrapped by Prettier, aria labels, responsive CSS); splitting R8–R10 off as the scope foresaw would remove only ~70 lines and still leave the task over budget.
- Impact: the user decided on 2026-12-08 to keep the task whole and record the overrun here.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | round 1: API 147 passed, 0 failed; web 188 passed, 0 failed (25 files). Round 2 (web only changed): web 188 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems (rounds 1 and 2) |
| build: `npm --prefix web run build` | built; the existing chunk-size warning only (rounds 1 and 2) |

## Notes for testing

- Start the emulators and both apps (`AGENTS.md`); sign in with an emulator Google account.
- Manual checks are the plan's: Sunday off and 07:30 kept after a reload; EN, sign out, RO on the sign-in page, same user signs in again → English; rows fit at 360 px with 44 px targets.
- `digestTime` is stored only; nothing reads it until `daily-digest`.
