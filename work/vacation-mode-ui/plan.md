---
task: vacation-mode-ui
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Vacation mode in the web app (Settings away dates, Today away state)

## Summary

Settings gets an "Away" section (new `AwayPeriodSettings.vue`): it shows the saved period, picks a new one in a Vuetify `VDateInput` (`multiple="range"`), checks it with the API's rules, saves or clears it through `household.updateProfile`. Today shows a new `TodayAway.vue` when the plan has `away`, with "I'm back", which shortens the period to yesterday. A pure `awayPeriod.js` holds the rules. Vuetify's texts and date locale go through vue-i18n (its adapter), so the picker follows the app language. No API change.

## Context

- `web/src/stores/household.js`: `pickPreferences` keeps only `locale`, `timeBudget`, `digestTime`; `away` from `GET`/`PATCH /me` is dropped today. `updateProfile(changes)` patches and replaces `profile`.
- `web/src/stores/plan.js`: `load()` (loading state, error state with status) is enough to reload after "I'm back"; no change.
- `web/src/views/TodayView.vue`: the loaded branch shows `BaseState empty` or the plan; an away plan has no chores, so the away branch must come before `empty`.
- `web/src/views/SettingsView.vue` (267 lines, VUE-1): sections with `data-testid`; `DigestSettings` is the model of a self-contained section.
- `web/src/days.js`: `todayIn`, `addDays`, `isDay` (D100); `web/src/planActions.js`: `formatDay(day, locale)` (reused for every shown day).
- `web/src/plugins/vuetify.js` + `main.js`: Vuetify has no locale setting; `createAppVuetify()` is called bare by every spec (TEST-7).
- `api/src/validation/users.js` `checkAway`: `from`/`to` real days, `to ≥ from`, at most 90 days both ends included, `to ≥ UTC today − 1`, `from ≤ UTC today + 365` (D135). `api/src/plan.js` `heldBack`: chores due while away come back on `to + 1 + floor(i·k/n)`, `k = min(7, period length)`, so the spread runs while `to < today < to + k` (D133).
- Vuetify 4.3.6: `vuetify/locale` exports `ro` and `en` (same keys, no `|` or `@`, checked); `vuetify/locale/adapters/vue-i18n` exports `createVueI18nAdapter({ i18n, useI18n })`, whose `current` is the i18n global locale ref; the date adapter maps `ro`→`ro-RO`, `en`→`en-US` and takes the first weekday from the locale. The range picker's model is `[start]` after one click and `[start, end]` after the second; a second click on the start day empties it.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/awayPeriod.js` | create | pure rules: day key ↔ `Date`, form check, save body, "I'm back" body, spread window, status |
| 2 | `web/src/components/AwayPeriodSettings.vue` | create | the Settings section (R1–R5, R8) |
| 3 | `web/src/components/TodayAway.vue` | create | the Today away state and "I'm back" (R6–R8) |
| 4 | `web/src/views/SettingsView.vue` | modify | one new section with `AwayPeriodSettings` |
| 5 | `web/src/views/TodayView.vue` | modify | the away branch before the empty state |
| 6 | `web/src/stores/household.js` | modify | `pickPreferences` keeps `away` |
| 7 | `web/src/plugins/vuetify.js` | modify | optional `i18n` argument: vue-i18n adapter and Vuetify's `ro`/`en` messages (R9) |
| 8 | `web/src/main.js` | modify | keeps the i18n instance and passes it to `createAppVuetify` |
| 9 | `web/src/i18n/locales/away/ro.json`, `en.json` | create | the texts of both components (VUE-5), one feature key `away` |

## Steps

### Step 1. `awayPeriod.js` (JS-8: no imports but `days.js`)

Constants mirror the API: `MAX_AWAY_DAYS = 90`, `MAX_AWAY_AHEAD = 365`, `SPREAD_DAYS = 7`. Exports:

- `toDayKey(date)` / `toDate(day)`: local getters and `new Date(y, m − 1, d)`, never `toISOString` or `new Date("YYYY-MM-DD")`, which shift the day by the zone (D99's concern).
- `spanDays(from, to)`: days in the period, both ends included (`Date.parse` of both keys at `T00:00:00Z`, difference / day + 1).
- `checkRange(dates, utcToday)` → an error key under `away.settings.errors` or `null`: fewer than two dates → `incomplete`; `spanDays > 90` → `tooLong`; `to < utcToday − 1` → `ended`; `from > utcToday + 365` → `tooFar`. The today-relative rules use the UTC day, exactly as the API (D135, VUE-7), so the web never refuses what the API accepts.
- `rangeBody(dates)` → `{ away: { from, to } }` from the first and last date.
- `backBody(away, day, utcToday)` (R7), `day` = the household's day of the plan:

```js
export function backBody(away, day, utcToday) {
  const yesterday = addDays(day, -1);
  // Before the start, or before the API's own limit (D135): nothing left to keep, clear it.
  if (yesterday < away.from || yesterday < addDays(utcToday, -1)) {
    return { away: null };
  }
  return { away: { from: away.from, to: yesterday } };
}
```

- `inSpread(away, today)` (R5): `away.to < today && today < addDays(away.to, min(SPREAD_DAYS, spanDays))`. The API releases the last held chore on `to + k`, so `to + k − 1` is the last day with held chores (`heldBack`); the scope's examples (yesterday: shown; 10 days ago, future: not) hold.
- `statusOf(away, today)` (R1): `none` without a period, `upcoming` (`today < from`), `ongoing`, `ended` (`to < today`).

### Step 2. `household.js`

`pickPreferences({ locale, timeBudget, digestTime, away })` adds `...(away && { away })`; the comment on `profile` lists `away?`. A cleared period is absent from the answer, so `profile.away` disappears after `away: null`.

### Step 3. Vuetify locale through vue-i18n (R9)

`createAppVuetify(i18n)`: with an `i18n` instance, merge Vuetify's own messages under `$vuetify` and set the adapter; without one (every existing spec), the options stay as today. `main.js` creates `const i18n = createAppI18n()` and uses it twice. Every Vuetify text (date picker titles, aria labels, "{0} selected") then comes from vue-i18n, one translation mechanism (refines D33/D13; for task-doc-updates).

```js
import { useI18n } from "vue-i18n";
import { en, ro } from "vuetify/locale";
import { createVueI18nAdapter } from "vuetify/locale/adapters/vue-i18n";

export function createAppVuetify(i18n) {
  // The adapter shares vue-i18n's locale ref, so a language switch reaches the pickers (R9).
  const locale = i18n && {
    adapter: createVueI18nAdapter({ i18n, useI18n }),
  };
  i18n?.global.mergeLocaleMessage("ro", { $vuetify: ro });
  i18n?.global.mergeLocaleMessage("en", { $vuetify: en });
  return createVuetify({ /* display, icons, theme as today */ ...(locale && { locale }) });
}
```

### Step 4. `AwayPeriodSettings.vue` (VUE-1, under about 120 lines)

- `SettingsView` renders the section only when `household.state === 'loaded'` (the profile is `null` while loading or after a failed load, so no false "No away period"). `range` is filled by a `watch(() => household.state, …, { immediate: true })` on `loaded`, as the preferences form does, so a profile loaded by Retry fills it too.
- State (one component only, VUE-2): `range` (`Date[]`, from `household.profile.away` with `toDate`, and again after each save), `error` (key), `reason` (key), `pending`, `saved`, `timezone` (`null`).
- On mount, when `household.currentId` is set: `get(\`/households/${id}\`)` for its `timezone`; a failure leaves it `null` (no fallback to the browser's zone, D29). `today` = `todayIn(timezone)` when known; the hint (R5) is shown only with a known zone; `statusOf` uses `today`, or the UTC day without a zone.
- Shows: heading; the saved period as `formatDay(from)` – `formatDay(to)` with the status text, or "No away period" (R1).
- `v-date-input` with `multiple="range"`, `v-model="range"`, a translated `label`, `:error-messages`, `min-height`/density giving a 44px target (VUE-6), `data-testid="away-range"`.
- Save (`type="submit"` in a `form @submit.prevent`): return when `pending`; `error = checkRange(range, todayIn("UTC"))`; if set, stop (no request, R3). Else `pending`, `await household.updateProfile(rangeBody(range))`, `saved = true`. On failure: `error.fields?.away` → `error = "away.settings.errors.invalid"` (a translated key, as `apiFieldErrors` in `memberPreferences.js`, never the API's English text, VUE-5); else `reason = reasonOf(error)` in a `v-alert` (R8). The picked `range` stays.
- Clear (`v-if` a saved period): same guard, `updateProfile({ away: null })`, then `range = []` (R4). Hint under it when `inSpread(profile.away, today)` (R5).
- Both buttons `:loading="pending"` and `:disabled="pending"`, `min-height="44"` (R8, VUE-6).

### Step 5. `TodayAway.vue` and `TodayView.vue`

- Props `away` (`{ from, to }`) and `day` (the plan's day); emits `back`.
- Text `away.today.message` ("You are away until {to}; your chores go to the others as shared chores") with `{ to: formatDay(away.to, locale) }` (R6); button "I'm back" (`min-height="44"`, `:loading`/`:disabled` while pending).
- Click: return when pending; `await household.updateProfile(backBody(away, day, todayIn("UTC")))`, then `emit("back")`; on failure a `v-alert` with `failureMessage("away.today.error", error)` and the state stays (R8).
- `TodayView.vue`: inside the loaded branch, `<TodayAway v-if="plan.plan.away" :away="plan.plan.away" :day="plan.plan.day" @back="plan.load()" />`, and the existing `BaseState v-if="empty"` becomes `v-else-if`. `load()`, not `refresh()`: a failed reload shows the error state with Retry instead of a stale away state.

### Step 6. `SettingsView.vue` and texts

- After the preferences section: `<section v-if="household.state === 'loaded'" class="mb-6" data-testid="away"><AwayPeriodSettings /></section>` and its import (about 4 lines).
- `locales/away/{ro,en}.json`, one key `away` with `settings.{title,none,period,status.{upcoming,ongoing,ended},label,save,saved,clear,spreadHint,saveError,clearError,errors.{incomplete,tooLong,ended,tooFar,invalid}}` and `today.{message,back,error}`; Romanian is the default text.

## Interfaces and data

- UI: Settings → "Away" section: saved period and status, one range field, Save, Clear (with the spread hint). Today → on an away day, the away message with `to` and "I'm back" instead of the plan.
- API used (unchanged): `PATCH /api/me` with `{ away: { from, to } }` or `{ away: null }` → 200 profile, or 400 `{ fields: { away } }`; `GET /api/households/:id` for `timezone`; the plan's `away` (D132–D136).
- Store: `household.profile` gains `away?: { from, to }`. `createAppVuetify(i18n?)` gains an optional argument.
- No data model change, no configuration, no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/awayPeriod.spec.js` | `toDayKey`/`toDate` round trip keeps the day; `checkRange`: one date `incomplete`, 91 days `tooLong` (90 passes), ended before UTC yesterday, start past 365 days | R2, R3 | new |
| T2 | same | `backBody`: started 3 days ago → `to` = yesterday; started today → `null`; yesterday before the UTC limit → `null` | R7 | new |
| T3 | same | `inSpread`: `to` yesterday true, last held day true, `to + k` false, 10 days ago false, future false | R5 | new |
| T4 | `web/src/stores/__tests__/household.spec.js` | the profile keeps `away` from `GET /me` and from the `PATCH` answer, and loses it after `away: null` | R1, R4 | new |
| T5 | `web/src/components/__tests__/AwayPeriodSettings.spec.js` | a saved period shows both days formatted in English and Romanian | R1 | new |
| T6 | same | a range set through `findComponent(VDateInput).vm.$emit("update:modelValue", [d1, d2])`, Save → one `PATCH /me` with the day keys, the new period and "Saved" | R2 | new |
| T7 | same | a 91-day range → no PATCH, the field error; a 400 with `fields.away` → the translated error under the field, the range kept | R3 | new |
| T8 | same | Clear → one PATCH `{ away: null }`, "No away period" | R4 | new |
| T9 | same | with the household GET giving a zone: `to` = yesterday shows the hint; a future period does not | R5 | new |
| T10 | same | a 500 on Save → error alert with the reason, period unchanged; a second click while pending sends nothing | R8 | new |
| T11 | `web/src/views/__tests__/TodayView.spec.js` | a plan with `away` → the message with `to` formatted, "I'm back", no chore rows and no empty text | R6 | new |
| T12 | same (adds `patch` to the spec's `@/api/http.js` mock) | "I'm back" → PATCH `to` = the plan's yesterday, then the plan GET again; a period from today → `away: null` | R7 | new |
| T13 | same | a 500 on "I'm back" → error alert, the away state stays | R8 | new |
| T14 | `web/src/plugins/__tests__/vuetify.spec.js` | a `VDatePicker` mounted with `createAppVuetify(i18n)` shows a Romanian month name, then an English one after `i18n.global.locale` changes | R9 | new |
| — | every existing spec, especially `SettingsView.spec.js` (no `householdIds`, so no household GET; the section is absent in the loading and error states) and `locales.spec.js` (the new `away` files) | | | existing |

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix api test` (unchanged API, run once at the end), `npm --prefix web run lint`, `npm --prefix web run build`. Without a test: the picker at 360px in both languages and themes, and "I'm back" against the emulators (`start`), in task-testing.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | | |

## Size

- Production code: about 270 changed lines in 10 files (`awayPeriod.js` ~60, `AwayPeriodSettings.vue` ~110, `TodayAway.vue` ~50, `vuetify.js` ~12, `main.js` ~3, `household.js` ~2, `SettingsView.vue` ~4, `TodayView.vue` ~4, the two `away` JSON files ~25 each); new runtime dependencies: none.
- Increment budget: fits (at the 10-file edge, counting the translation files).

## Departures from the scope

| Scope text | Plan | Why |
| --- | --- | --- |
| Constraints: the web compares with the household's day and leaves the edge cases to the API's 400 | the form's today-relative rules (R3) use the UTC day | the API checks the UTC day (D135); the same day makes the web refuse exactly what the API refuses (VUE-7), with no edge case left; the household's day is still used for "I'm back" and the hint |
| R5: the hint while today is at most `min(7, period length)` days after `to` | while `to < today < to + k` | `heldBack` releases the last chore on `to + k`, so that day nothing is held and the hint would be wrong; R5's acceptance examples still hold |

## Risks

- A one-day period cannot be picked by clicks (a second click on the start day empties Vuetify's range): typing the range may work; otherwise a known limitation for task-doc-updates.
- The adapter changes the source of every Vuetify built-in text: the existing specs call `createAppVuetify()` without i18n and keep Vuetify's defaults; the app run in task-testing checks the other components (selects, infinite scroll) still show their texts.
- `profile.away` is filled at load and after saves; Settings fills `range` at setup, so a period changed by "I'm back" shows on the next visit (the component remounts).
- The UTC day for the form's rules and the household's day for "I'm back" and the hint can differ by one day near midnight: the rules follow the API (D135), the plan follows the household (D133).

## Changes since the previous version

—
