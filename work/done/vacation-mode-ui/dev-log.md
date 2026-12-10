---
task: vacation-mode-ui
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: vacation-mode-ui

One entry per increment, in commit order. All four critique suggestions were applied (user's request); each is marked "critique suggestion" where it landed.

## Increment 1: plan step "1. `awayPeriod.js`"

- Commit: `45705bf` feat(vacation-mode-ui): add the away period rules
- Changes: `web/src/awayPeriod.js`: constants, `toDayKey`/`toDate`, `spanDays`, `checkRange`, `rangeBody`, `backBody`, `inSpread`, `statusOf`; imports only `days.js` (JS-8)
- Decisions: a private `endsOf(dates)` maps the model to day keys, sorts them and takes the first and last, shared by `checkRange` and `rangeBody` (critique suggestion 3: works whether the model holds `[start, end]`, every day of the range, or an end clicked before the start). `checkRange` also returns `incomplete` for a non-array model.
- Tests: T1 (round trip incl. a picker end-of-day `Date`; `incomplete`, 90 passes / 91 `tooLong`, `ended` at UTC yesterday − 1 vs yesterday, `tooFar`); first/last of an unsorted three-date model; T2 (`to` = yesterday; from today → `null`; household a day behind UTC → `null`); T3 (yesterday, `to + 6` true; `to + 7`, 10 days ago, future, two-day period at `to + 2` false)
- Review focus: `toDayKey` uses local getters on purpose (the picker's `Date` is local midnight / end of day); `inSpread` window `to < today < to + k`
- Deviation from the plan: none

## Increment 2: plan step "2. `household.js`"

- Commit: `bb8d519` feat(vacation-mode-ui): keep the away period in the household profile
- Changes: `web/src/stores/household.js`: `pickPreferences` keeps `away`; the `profile` comment lists `away?`
- Decisions: none
- Tests: T4 (away from `GET /me`, replaced by a `PATCH` answer, gone after `away: null`)
- Review focus: none
- Deviation from the plan: none

## Increment 3: plan step "3. Vuetify locale through vue-i18n"

- Commit: `3ddf16a` feat(vacation-mode-ui): take Vuetify's texts and date locale from vue-i18n
- Changes: `web/src/plugins/vuetify.js`: optional `i18n` argument → vue-i18n adapter and `$vuetify` messages (`ro`, `en`); `web/src/main.js`: one i18n instance for `app.use` and `createAppVuetify`
- Decisions: none beyond the plan's snippet
- Tests: T14 in `plugins/__tests__/vuetify.spec.js`: a `VDatePicker` with `createAppVuetify(i18n)` shows "Selectați data" and weekdays starting Monday (`lmmjvsd`), then "Select date" and Sunday first (`smtwtfs`) after `i18n.global.locale` changes. Asserted on the title and weekday order instead of a month name: the header shows the short month ("dec.")
- Review focus: every Vuetify built-in text in the app now comes from vue-i18n (specs without i18n keep Vuetify's defaults); the main chunk grows by about 5.6 kB (2.4 kB gzip); the build's "chunks larger than 500 kB" warning was already there on `main`
- Deviation from the plan: none

## Increment 4: plan step "4. `AwayPeriodSettings.vue`" (with the texts of step 6)

- Commit: `0df31c9` feat(vacation-mode-ui): add the away period section of Settings
- Changes: `web/src/components/AwayPeriodSettings.vue`: the section (saved period with status, `v-date-input multiple="range"`, Save, Clear, spread hint, Saved, failure alert); `web/src/i18n/locales/away/{ro,en}.json`: every `away` text, Settings and Today
- Decisions: one `send(body, failKey)` for Save and Clear (pending guard, `fields.away` → `errors.invalid`, otherwise a `{ key, reason }` alert); after a success it refills `range` from the store, so Clear empties the field without a separate `range = []`. The field error is reset on `update:model-value`. The status uses the UTC day until the household zone is known; the hint needs the zone. 169 lines (critique suggestion 4: under 200, VUE-1)
- Tests: T5 (both days formatted in en and ro, with status), T6 (picked range → one PATCH with day keys, new period, "Saved"), T7 (91 days → no PATCH, `tooLong` under the field; 400 `fields.away` → translated `invalid`, API text not shown, range kept), T8 (Clear → one PATCH `away: null`, "No away period", Clear gone), T9 (hint for `to` = yesterday, none for a future period), T10 (500 → saveError + server reason, period unchanged; second Save while pending sends nothing). Only `Date` is faked (2026-12-10).
- Review focus: the pending guard runs before `checkRange`; a failed GET of the household leaves `timezone` null (no browser zone, D29)
- Deviation from the plan: the translation files (plan step 6) came with this step, as the component needs them; the hint is under the button row (Save and Clear side by side), not under Clear alone

## Increment 5: plan step "5. `TodayAway.vue` and `TodayView.vue`"

- Commit: `47d36ab` feat(vacation-mode-ui): show the away state on Today with I'm back
- Changes: `web/src/components/TodayAway.vue`: message with `to`, "I'm back", error alert; `web/src/views/TodayView.vue`: `TodayAway` before the empty state, `BaseState empty` → `v-else-if`, `@back="plan.load()"`
- Decisions: the live chip, the room button and the plan message stay above the away state (unchanged branch layout)
- Tests: T11 (Romanian message with `to` formatted, the button, no rows, no empty text), T12 (`to` = the plan's yesterday, the plan GET again and its rows; a period from today → `away: null`), T13 (500 → error with reason, away state stays, no reload); the spec's `@/api/http.js` mock gains `patch`; only `Date` is faked (2026-12-07)
- Review focus: `backBody` gets the plan's day and the UTC day (D133, D135)
- Deviation from the plan: none

## Increment 6: plan step "6. `SettingsView.vue`"

- Commit: `d10a26a` feat(vacation-mode-ui): show the away section in Settings
- Changes: `web/src/views/SettingsView.vue`: the `away` section after preferences, only when `household.state === 'loaded'`
- Decisions: none
- Tests: the existing load-error test in `SettingsView.spec.js` also checks the section is absent in the error state and present after Retry (an added assertion, listed in the plan's "existing" row; nothing weakened, TEST-7)
- Review focus: none
- Deviation from the plan: none

## Deviations for the whole task

- Size: about 361 changed production lines in 8 code files, plus 66 in the two JSON files (10 files), against about 300 (plan: ~270). Mostly `AwayPeriodSettings.vue` (169 vs ~110: prettier-wrapped attributes, why-comments). The user accepted it, without trimming or splitting.
- Plan risk 3, reworded (critique suggestion 1): Settings fills `range` from a `watch` on `household.state` and after each save; "I'm back" updates `household.profile` through `updateProfile`, so Settings shows the shortened period on its next mount anyway.
- For task-doc-updates (critique suggestion 2): the hint shows until `to + k − 1` even when fewer than `k` chores were held back (they return sooner; the web does not know the count). The hint text says only that clearing brings them "all at once", so it does not promise chores are still coming; still worth a known-issues line.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 234 passed, 0 failed |
| test: `npm --prefix web run test:unit -- --run` | 309 passed, 0 failed |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built; the "chunks larger than 500 kB" warning already exists on `main` |
| e2e: `npm --prefix web run test:e2e` | run because step 3 changes `main.js`: 1st run failed, the next two passed; Vite pre-bundled `vuetify/locale` and its adapter during the 1st run (its cache predated the new imports: re-optimize and page reload mid-journey); the journey uses no Vuetify built-in text |

## Notes for testing

- Start the emulators, the API and the web app (`start` in `AGENTS.md`); sign in, open Settings → "Absență" / "Away".
- One-day period: a second click on the start day empties Vuetify's range; try typing the range into the field (plan risk 1).
- Check the picker at 360px in both languages and themes, and after switching language (month names, first weekday, "Selectați data").
- The specs set the range through `update:modelValue`; check the real picker: with a saved period, is the whole range highlighted and the field text right? Does a typed range, then Enter, save the typed days?
- Check other Vuetify built-in texts (selects' "No data", infinite scroll) still show after the locale change.
- "I'm back": set a period that includes today, open Today, press "I'm back"; the plan should load; Settings then shows `to` = yesterday and the spread hint.
