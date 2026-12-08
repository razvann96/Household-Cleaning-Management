---
task: member-settings-ui
artifact: plan
version: 2
scope_version: 1
answers_critique_round: 1
---

# Plan: Member preferences in Settings

## Summary

`PATCH /api/me` accepts any non-empty subset of `timeBudget`, `locale` and `digestTime`; `PUT /api/me` takes the UI language for a newly created profile only (R10, one atomic write). The household store, which already loads `GET /me`, keeps the profile's preferences and saves them. Settings gets a weekday budget and digest time form, backed by a pure helper. A sign-out makes the store forget whose profile it holds, so every sign-in reloads it. `App.vue` applies the profile's language each time the profile loads. When a profile is loaded, the language switcher also saves the language.

## Context

- `api/src/validation/users.js`: `parsePatchMeBody` requires `timeBudget`; `checkTimeBudget` stays as it is. `validation/households.js` exports `checkLocale` (`undefined` passes) and `collect` (drops `undefined` values).
- `api/src/db/users.js`: `toProfile` is an explicit pick (API-9), and `upsertProfile` creates profiles with `locale: "ro"`.
- `api/src/routes/me.js`: PUT ignores the body (SEC-2: name and email come from the token).
- `web/src/stores/household.js`: `load` reads `GET /me` but keeps only `householdIds`; `state` drives the guard and the D84 gate in `App.vue`. `ensureLoaded` returns at once for the same uid, and stores outlive sign-out (KI-auth-web-google-3), so today a same-user re-sign-in never reloads.
- `web/src/i18n/index.js`: `setLocale(localeRef, code)` sets vue-i18n, `<html lang>` and the saved choice, which is everything R8 needs, so this file is unchanged. A store cannot reach the locale ref (`useI18n` works only in components), so R8 lives in `App.vue`.
- `web/src/stores/auth.js`: `signIn` calls `put("/me")`; `put` returns only the body, so 201 and 200 look the same to the client. That is why R10 moves to the server.
- D84: a failed profile load already replaces every protected page with the shell's error and Retry, so Settings' own error state (R11) is a fallback the shell normally covers first.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/users.js` | modify | `parsePatchMeBody` accepts any subset; adds `checkDigestTime` and `parsePutMeBody` |
| 2 | `api/src/db/users.js` | modify | `toProfile` picks `digestTime`; `upsertProfile` takes `locale` for a new profile |
| 3 | `api/src/routes/me.js` | modify | PUT passes the parsed `locale` to `upsertProfile` |
| 4 | `web/src/memberPreferences.js` | create | pure form helper: `DAYS`, `toForm`, `setAvailable`, `checkForm`, `toBody`, `apiFieldErrors` |
| 5 | `web/src/stores/household.js` | modify | `profile` (`{ locale, timeBudget?, digestTime? }`), `updateProfile(changes)` and `forget()` |
| 6 | `web/src/views/SettingsView.vue` | modify | preference states and form above the status block; removes `TODO(TD-web-layout-shell-2)` |
| 7 | `web/src/App.vue` | modify | calls `forget()` at sign-out; applies the profile's language when the store turns `loaded` (R8) |
| 8 | `web/src/components/LanguageSwitcher.vue` | modify | PATCHes `locale` when the profile is loaded; snackbar on failure (R9) |
| 9 | `web/src/stores/auth.js` | modify | `put("/me", { locale })` with the current UI language (R10) |
| 10–11 | `web/src/i18n/locales/pages/{ro,en}.json` | modify | `pages.settings.preferences.*` texts, same keys in both |

## Steps

### Step 1. API validation (`validation/users.js`)

Import `checkLocale` with `collect`. Add `DIGEST_TIME = /^([01]\d|2[0-3]):[0-5]\d$/`. `checkDigestTime(value)` checks `typeof value === "string"` before the pattern (SEC-9) and returns `{ value }` or `{ error: "Give a time as HH:MM, from 00:00 to 23:59" }`.

```js
export function parsePatchMeBody(body) {
  const { timeBudget, locale, digestTime } = body ?? {};
  const parsed = collect({
    timeBudget: timeBudget === undefined ? {} : checkTimeBudget(timeBudget),
    locale: checkLocale(locale), // undefined passes and is dropped by collect
    digestTime: digestTime === undefined ? {} : checkDigestTime(digestTime),
  });
  // Nothing valid left (an empty body or only unknown fields): nothing to write (API-5).
  if (parsed.value && Object.keys(parsed.value).length === 0) {
    return { fields: { body: "Give timeBudget, locale or digestTime" } };
  }
  return parsed;
}

// The UI language for a new profile; anything else is ignored, never a 400: sign-in must not fail on it.
export function parsePutMeBody(body) {
  const { locale } = body ?? {};
  return checkLocale(locale).error ? undefined : locale;
}
```

`null` for any of the three is an error on that field; no value is ever unset.

### Step 2. Storage (`db/users.js`)

- `toProfile` also destructures `digestTime` and adds `...(digestTime && { digestTime })`, the same conditional spread as `timeBudget`.
- `upsertProfile({ uid, email, name, locale })`: a new profile gets `locale: locale ?? DEFAULT_LOCALE`. The refresh branch never touches `locale`, so an existing profile keeps its language (R8 wins). `updateProfile` is unchanged: `tx.update` writes only the parsed fields (DATA-6).

### Step 3. Route (`routes/me.js`)

PUT: `userStore.upsertProfile({ ...req.user, locale: parsePutMeBody(req.body) })`. Name and email still come only from the token (SEC-2). The comment changes to "only `locale` is read, and only when the profile is created". PATCH is unchanged; its 400 is still `Invalid profile` with `fields`.

### Step 4. Pure helper (`web/src/memberPreferences.js`, JS-8)

- `DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]` (display order, Monday first), `DEFAULT_MINUTES = 30`, `MAX_MINUTES = 600`, `DEFAULT_DIGEST_TIME = "08:00"`.
- `toForm(profile)` returns `{ days: { mon: { available, minutes }, … }, digestTime }`, where `minutes` is text (as in `choreForm.js`), `available = stored > 0`, an unset budget gives 30 on every day, and an unset `digestTime` gives `"08:00"` (R4, R6).
- `setAvailable(day, on)` returns a new day: off is `{ available: false, minutes: "0" }`; on is `{ available: true, minutes: "30" }` when the minutes were 0, else it keeps them.
- `checkForm(form)` returns `{ errors }` keyed by day or `digestTime`: an available day needs trimmed digits 0–600 (`ERROR.minutes`); `digestTime` must match the API's pattern (`ERROR.digestTime`). Same limits as the API (VUE-7).
- `toBody(form)` returns `{ timeBudget: { sun, mon, tue, wed, thu, fri, sat }, digestTime }`: all seven API keys in `sun…sat`, numbers, and 0 for a day that is off (R5, R7).
- `apiFieldErrors(fields)`: `timeBudget` becomes the budget-group error, `digestTime` the field's error, and anything else returns `null` (a general message). `ERROR` holds the translation keys.

### Step 5. Household store

Add `profile = ref(null)`. `load` sets `profile.value = pickPreferences(answer)` (`{ locale, timeBudget, digestTime }`, absent keys left out) **before** `state.value = "loaded"`, so R8's watch never reads a stale profile; an error sets it to `null`. Import `patch` from `http.js`.

```js
// Only after the PATCH succeeds; an ApiError propagates and the profile stays as it was.
async function updateProfile(changes) {
  const answer = await patch("/me", changes);
  profile.value = pickPreferences(answer);
  return profile.value;
}

// At sign-out: the next ensureLoaded reloads even for the same uid, so each sign-in
// reads the current profile and R8 runs again. The data stays until then (no flash).
function forget() {
  loadedFor = null;
}
```

`updateProfile` does not touch `state`, so the D84 gate and R8's watch never see a PATCH. Return `profile`, `updateProfile` and `forget`.

### Step 6. Settings page

Script: import the household and auth stores and the helper. Keep `form = ref(null)`, `errors`, `generalError`, `pending` and `saved`. A `watch(() => household.state, (s) => { if (s === "loaded") form.value = toForm(household.profile) }, { immediate: true })` fills the form on each load only, so a switcher `locale` PATCH (which replaces `household.profile`) never resets unsaved budget edits. After its own save, Settings sets `form.value = toForm(answer)`.

- `toggle(day, on)` sets `form.value.days[day] = setAvailable(day, on)`.
- `save()` returns at once while `pending`. It runs `checkForm`; with errors it sends no request. Otherwise it awaits `household.updateProfile(toBody(form.value))` and sets `saved`. On an error it maps `apiFieldErrors(error.fields)` or sets `generalError` and keeps the entered values (R7).
- `retry()` calls `household.ensureLoaded(auth.user.uid)` (R11).

Template, in this order: the "New household" section; the preferences `<section>` with an `h2`; then the unchanged status section (R11).

- `idle` or `loading`: `BaseState` loading.
- `error`: `BaseState` error with a 44 px Retry button and no form.
- `loaded`: a `<form @submit.prevent="save">`:
  - one row per `DAYS` entry with the translated day name, a `v-switch` (label "Available", `aria-label` with the day) and a `v-text-field type="number"` (`min` 0, `max` 600, suffix "min", `:disabled="!available"`, `error-messages` translated);
  - the budget-group error;
  - a `v-text-field type="time"` for the digest time (R6);
  - a submit `v-btn` with `:loading="pending"`;
  - a `role="status"` "Saved" text and a `generalError` `v-alert`.
- Remove the TODO comment.

### Step 7. Profile language at every sign-in (`App.vue`, R8)

Take `locale` from `useI18n()` and import `SUPPORTED_LOCALES` and `setLocale`.

```js
// Signed out (button, expiry, another tab): the next sign-in, even as the same user,
// reloads the profile, and the "loaded" branch below applies its language (C1).
watch(() => auth.user?.uid, (uid) => { if (!uid) household.forget(); }, { flush: "sync" });

// in the existing household.state watch (already immediate):
if (state === "loaded") {
  const code = household.profile?.locale;
  if (SUPPORTED_LOCALES.includes(code) && code !== locale.value) {
    setLocale(locale, code); // the profile wins over this browser's saved choice
  }
}
```

Every sign-in now makes the guard's `ensureLoaded` run `load`, so `state` goes `loading` → `loaded` and the language is applied: first sign-in, re-sign-in as the same uid, another uid, page reload and Retry. It never runs after a PATCH, because `updateProfile` leaves `state` on `loaded`, so a failed R9 save keeps the new UI language. The `uid` watch is `sync`, so `forget()` has run before any sign-in that follows; it is not `immediate`, because at start-up `loadedFor` is already `null`. Checked: `SignInView` navigates to a protected route after `signIn`, so the guard calls `ensureLoaded`; nothing calls it while signed out.

### Step 8. Switcher (`LanguageSwitcher.vue`, R9)

`choose(code)`: return when `code === locale.value`, then `setLocale(locale, code)`. When `auth.user && household.state === "loaded"`, it awaits `household.updateProfile({ locale: code })`; a failure sets `saveFailed`. The PATCH lives in the click handler, never in a watch, so R8's programmatic change sends nothing. The template adds a `v-snackbar v-model="saveFailed"` (`timeout` 5000) with `t("pages.settings.preferences.languageError")`. When signed out (the sign-in page), it behaves as before (D17).

### Step 9. Sign-in (`auth.js`, R10)

`put("/me", { locale: document.documentElement.lang })`. The comment says the value is the UI language, kept in step by `createAppI18n` and `setLocale` (the saved choice, D17). The server uses it only on create, so the guard's later `GET /me` already returns it. There is no separate locale request that could fail after the PUT, so the compensating sign-out is unchanged.

### Step 10. Translations

Both files get `pages.settings.preferences`: `title`, `intro`, `days.{mon…sun}`, `available`, `minutesSuffix`, `digestTime`, `digestHint`, `save`, `saved`, `retry`, `loadError`, `saveError`, `languageError` and `errors.{minutes,digestTime,timeBudget}`. The `locales.spec.js` key-parity test covers them.

## Interfaces and data

- `PATCH /api/me` body: any non-empty subset of `timeBudget` (as before, whole), `locale` (`"ro"` | `"en"`) and `digestTime` (`"HH:MM"`). 200 returns the profile. 400 `Invalid profile` returns `fields.body`, `fields.timeBudget`, `fields.locale` or `fields.digestTime`, written before any read. 404 means no profile.
- `PUT /api/me` body: an optional `{ locale }`, used only when the profile is created; an invalid or missing value means `"ro"`. Responses are unchanged.
- User entity: `digestTime` is an optional `"HH:MM"` string, returned only when set, and `locale` is now `"ro"` or `"en"`. There is no migration.
- Settings screen: the budget rows (Mon–Sun), the digest time and Save, then the system status.
- The switcher saves the language when signed in.
- No new dependencies.
- Decisions for task-doc-updates: (1) the profile language wins at every sign-in, replacing D17 when signed in; a sign-out makes the household store reload the profile at the next sign-in. (2) R10 runs through PUT's `locale` (one atomic write), not a 201-then-PATCH, which would have needed the response status from `http.js`; this extends D43.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/me.test.js` | budget set, then `PATCH { locale: "en" }` gives 200 with `locale: "en"` and the budget unchanged; a body with only an unknown field gives 400 `fields.body` | R1 | new |
| T2 | `api/test/me.test.js` | `{ locale: "fr" }` gives 400 `fields.locale`, and the stored document is unchanged | R2 | new |
| T3 | `api/test/me.test.js` | `{ digestTime: "07:30" }`, then GET returns it; `"7:30"`, `"24:00"` and `730` give 400 `fields.digestTime` | R3 | new |
| T4 | `api/test/me.test.js` | a first PUT with `{ locale: "en" }` gives 201 `locale: "en"`; a later PUT with `{ locale: "ro" }` keeps `"en"`; a first PUT with `{ locale: "fr" }` gives `"ro"` | R10 | new |
| T5 | `api/test/me.test.js` | the existing invalid-budget, empty-body and 404 tests still pass | R1 | existing |
| T6 | `web/src/__tests__/memberPreferences.spec.js` | `toForm` with no budget gives 7 days Monday first, 30, available, and 08:00; a 0-minute day is unavailable; `setAvailable` off and on | R4, R5, R6 | new |
| T7 | `web/src/__tests__/memberPreferences.spec.js` | `checkForm` flags 700 on that day and `"7:30"`; `toBody` sends all seven `sun…sat` keys with `sun: 0` when off, and `digestTime` | R5, R7 | new |
| T8 | `web/src/views/__tests__/SettingsView.spec.js` | loaded profile without budget: 7 rows available with 30; Sunday off and 07:30, then Save sends one `patch("/me", …)` with `sun: 0` and `digestTime: "07:30"` | R4, R5, R6, R7 | new |
| T9 | `web/src/views/__tests__/SettingsView.spec.js` | 700 on a day: no request and a translated error by the field; a 400 `fields.digestTime` shows the field error and keeps the entered values | R7 | new |
| T10 | `web/src/views/__tests__/SettingsView.spec.js` | store `error`: error text and Retry, no form; Retry calls `GET /me`; the status block follows the preferences | R11 | new (existing tests mock `patch` too) |
| T11 | `web/src/stores/__tests__/household.spec.js` | `load` keeps the preferences; `updateProfile` PATCHes and replaces them; a rejected PATCH keeps them and `state` stays `loaded`; after `forget()`, `ensureLoaded` with the same uid calls `GET /me` again | R1, R7, R8, R9 | new |
| T12 | `web/src/__tests__/App.spec.js` | i18n and the saved choice on `ro`, profile `locale: "en"`: after the guard loads it, the navigation is English, `<html lang>` is `en` and the saved choice is `en` | R8 | new |
| T16 | `web/src/__tests__/App.spec.js` | same uid in one tab: profile `locale: "en"` loaded, signed out, UI switched to `ro` on the sign-in page, signed in again as the same uid and navigated to a protected page: the UI is English and `GET /me` ran twice | R8 (C1) | new |
| T13 | `web/src/components/__tests__/LanguageSwitcher.spec.js` | signed in with the profile loaded: EN sends `PATCH /me { locale: "en" }`; a rejected PATCH keeps EN and shows the message; signed out: no request | R9 | new |
| T14 | `web/src/stores/__tests__/auth.spec.js` | `signIn` sends `put("/me", { locale })` with `<html lang>`; update the existing `toHaveBeenCalledWith("/me")` | R10 | existing (changed) |
| T15 | `web/src/__tests__/App.spec.js` | the language-switch test now mocks `patch` (the profile is loaded, so the switcher PATCHes) | R9 | existing (changed) |

Commands: install, test, lint and build from `AGENTS.md`.

Manual check (TEST-8):

1. With the emulators and both apps running, sign in, open Settings, switch Sunday off, set 07:30 and save, then reload. Sunday shows as unavailable and 07:30 is kept.
2. Choose EN, sign out, set RO on the sign-in page and sign in again as the same user, in the same tab. The UI is English.
3. At 360 px the rows fit with 44 px targets (VUE-6).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none: `digestTime` is stored and nothing reads it yet (out of scope) | — | `daily-digest` |

Closes TD-web-layout-shell-2.

## Size

- Production code: about 270 changed lines in 9 code files: `validation/users.js` ~30, `db/users.js` ~6, `me.js` ~4, `memberPreferences.js` ~65, `household.js` ~20, `SettingsView.vue` ~110, `App.vue` ~12, `LanguageSwitcher.vue` ~18, `auth.js` ~3. The 2 translation files add ~25 lines each. No new runtime dependencies.
- Increment budget: fits on lines. The 11 files (9 code + 2 JSON) are "about 10", and the user kept the task whole on 2026-12-07. If the code goes past 300 lines, the scope's split applies (R8–R10 to `profile-language`).

## Risks

- **Two quick switcher clicks:** the PATCH answers may come back out of order, and the last answer sets the store's `locale` while the UI keeps the last click. Accepted: the next load applies the server's value. Note it in `dev-log.md`.
- **Sign-out during a profile load:** `load` sets `loadedFor` after `forget()` ran, so the next same-uid sign-in skips the reload. Accepted (rare); KI-auth-web-google-3 stays open for the other stores.
- **D84 gate:** the shell shows the profile error before Settings can, so T10 mounts Settings with the store in `error` directly.
- **`<html lang>` as the source of the UI language in `auth.js`:** if anything other than `createAppI18n` or `setLocale` ever sets it, R10 sends the wrong value. The comment names the two writers.
- **Native `type="time"` with seconds:** some browsers may give `HH:MM:SS` if `step` is set. Do not set `step`; `checkForm` rejects any other shape before the request.

## Changes since the previous version

- C1: a sign-out now calls `household.forget()` (Steps 5 and 7), so every sign-in, including the same uid in the same tab, reloads the profile and applies its language. A PATCH still never triggers R8. Tests: T11 extended, new T16; manual check 2 states the same-uid case.
- Suggestion (Step 5): `profile` is set before `state = "loaded"`.
- Suggestion (Step 6): the Settings form is filled on load and after its own save only, so a switcher PATCH keeps unsaved edits.
- Suggestion (`Intl` weekday names): not taken; the day names stay in the translation files like every other UI text.
- Size updated to ~270 lines.
