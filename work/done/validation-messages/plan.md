---
task: validation-messages
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Messages for the errors the API sends

## Summary

A new pure module `web/src/apiErrors.js` maps a failed request to one of seven reason keys (`errors.network` … `errors.server`) in a new `locales/errors/` feature. `BaseState` gets an optional `reason` prop and appends the translated reason to its message; every load error and every write error passes one. The write sites keep the place's key and the reason together in one `{ type, key, reason }` object built by `failureMessage`. The place sentences drop their "Try again…" tail, which moves into the reason sentences. No store contract changes except `errorStatus` in the household store; no API change.

## Context

- `web/src/api/http.js`: `ApiError { status, fields }`, status 0 for no response; unchanged.
- `web/src/stores/{rooms,chores,plan}.js`: already keep `errorStatus` (null for a non-`ApiError` or no household); `household.js` does not, so the profile load (App, Settings) cannot tell why it failed.
- `web/src/components/BaseState.vue`: renders `message` (or `states.<type>`) with `role="alert"` for errors; used by every load error and by the form and delete dialogs.
- Field-error mapping (VUE-7) is already in place: `RoomFormDialog`/`ApplianceFormDialog`/`OnboardingView` (`fields.name`), `ChoreFormDialog` (`apiFieldErrors`), `SettingsView` (`apiFieldErrors`), `RoomCheckoffDialog` (`fields.minutes`); each falls back to one general key, which is where the reason goes (R8).
- Status-specific handling that stays (R9): 409 on a plain delete in `RoomDeleteDialog`/`ApplianceDeleteDialog`, 409 in `TodayView.onRecord`, 404 in `chores.remove` and `plan.remove`.
- `web/src/stores/auth.js`: `signIn()` rethrows the `PUT /me` `ApiError`; a popup failure has a Firebase `code` and stays as it is.
- `web/src/i18n/__tests__/locales.spec.js`: already checks that each feature folder has the same keys in `ro` and `en` under one key named after the folder.
- Size rule: `TodayView.vue`, `RoomCheckoffDialog.vue` and `SettingsView.vue` may grow by at most about 5 lines each; the splits stay with their TD entries (user, 2026-12-08, overriding the scope's "must not grow").

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/apiErrors.js` | create | `reasonOfStatus`, `reasonOf`, `failureMessage`, `REASONS` (R1) |
| 2 | `web/src/i18n/locales/errors/{ro,en}.json` | create | the seven reason sentences (R2) |
| 3 | `web/src/components/BaseState.vue` | modify | optional `reason` prop (a translation key) appended to the text |
| 4 | `web/src/stores/household.js` | modify | `errorStatus`, as in the other stores |
| 5 | `web/src/App.vue` | modify | profile load error with reason (R3) |
| 6 | `web/src/views/RoomsView.vue`, `RoomView.vue` | modify | load error with reason (R3) |
| 7 | `web/src/views/TodayView.vue` | modify | load error, Done/actions, Undo (R3, R6, R9) |
| 8 | `web/src/components/RoomCheckoffDialog.vue` | modify | chores load and save (R3, R6, R8) |
| 9 | `web/src/views/OnboardingView.vue` | modify | templates load, create (R3, R7, R8) |
| 10 | `web/src/views/SettingsView.vue` | modify | profile load and save (R3, R7, R8) |
| 11 | `web/src/components/LanguageSwitcher.vue` | modify | language save snackbar (R7) |
| 12 | `web/src/views/SignInView.vue` | modify | `PUT /me` failure at sign-in (R7) |
| 13 | `web/src/components/{Room,Appliance}{Form,Delete}Dialog.vue` | modify | four dialogs (R4, R8, R9) |
| 14 | `web/src/components/Chore{Form,Delete}Dialog.vue` | modify | two dialogs (R5, R8) |
| 15 | `web/src/i18n/locales/{auth,onboarding,pages,rooms,today}/{ro,en}.json` | modify | `auth.error.profile`; place sentences without their "try again" tail |
| 16 | tests listed under Tests | create / modify | |

## Steps

### Step 1. Reason module

`web/src/apiErrors.js`, pure apart from the `ApiError` class import (JS-8). A `Map`, not an object, so no inherited key can match.

```javascript
import { ApiError } from "@/api/http.js";

// The API's own text is developer text (VUE-5): only the status says why a request failed.
const BY_STATUS = new Map([
  [0, "network"], [400, "invalid"], [401, "session"],
  [403, "forbidden"], [404, "notFound"], [409, "conflict"],
]);
export const REASONS = [...BY_STATUS.values(), "server"];

// null (a store failure without an ApiError), 5xx and any other status read as a server problem.
export const reasonOfStatus = (status) => `errors.${BY_STATUS.get(status) ?? "server"}`;

export const reasonOf = (failure) =>
  reasonOfStatus(failure instanceof ApiError ? failure.status : null);

// What a page or dialog shows: its own sentence, then the reason.
export const failureMessage = (key, failure) => ({ type: "error", key, reason: reasonOf(failure) });
```

### Step 2. Reason sentences

`locales/errors/en.json` and `ro.json`, one top-level key `errors` (VUE-5). No `|`, `@`, `{` or `}` in the texts (vue-i18n syntax).

| Key | en | ro |
| --- | --- | --- |
| `network` | The server could not be reached. Check your connection and try again. | Serverul nu a putut fi contactat. Verifică conexiunea și încearcă din nou. |
| `invalid` | Some of the data is not valid. Check it and try again. | Unele date nu sunt valide. Verifică-le și încearcă din nou. |
| `session` | Your session has expired. Sign in again. | Sesiunea ta a expirat. Autentifică-te din nou. |
| `forbidden` | You are not allowed to do this. | Nu ai permisiunea să faci asta. |
| `notFound` | It no longer exists. Reload the page. | Nu mai există. Reîncarcă pagina. |
| `conflict` | It changed in the meantime or is not allowed now. Reload the page and try again. | S-a schimbat între timp sau nu este permis acum. Reîncarcă pagina și încearcă din nou. |
| `server` | The server had a problem. Try again later. | Serverul a avut o problemă. Încearcă din nou mai târziu. |

Then, in both languages, drop the trailing advice ("Try again (later).", "Please try again.", "Check your connection and try again.", "Încearcă din nou (mai târziu).", "Verifică conexiunea și încearcă din nou.") from: `rooms.error.load`, `rooms.form.error.save`, `rooms.delete.error`, `rooms.appliances.form.error`, `rooms.appliances.delete.error`, `rooms.chore.form.error.save`, `rooms.chore.delete.error`, `onboarding.profileError`, `onboarding.error.templates`, `onboarding.error.create`, `pages.settings.preferences.saveError`, `today.error.complete`, `today.error.undo`, `today.room.error.save`. Add `auth.error.profile`: "Sign-in failed: your profile could not be saved." / "Autentificarea nu a reușit: profilul tău nu a putut fi salvat." `auth.error.popup`/`failed` stay.

### Step 3. BaseState and the household store

`BaseState.vue`: prop `reason: { type: String, default: "" }`; `text` = the message, plus `" " + t(props.reason)` when `reason` is set. The template is unchanged.

`household.js`: `errorStatus = ref(null)`; `load()` sets it to `null` on success and to `error instanceof ApiError ? error.status : null` in the `catch` (as `rooms.load`); returned from the store.

### Step 4. Load errors (R3)

Add `:reason="reasonOfStatus(<store>.errorStatus)"` to the error `BaseState` of: `RoomsView` (`rooms`), `TodayView` (`plan`), `RoomCheckoffDialog` (`chores`), `App.vue` and `SettingsView` (`household`). `RoomView`: `reasonOfStatus(rooms.state === "error" ? rooms.errorStatus : chores.errorStatus)`, as a computed next to `failed`. `OnboardingView`: `catch (error)` keeps `loadReason.value = reasonOf(error)` in a new ref and passes it.

### Step 5. Write errors (R4–R8)

Pattern for each dialog and page: the ref holding a key (`errorKey`; `error` in `RoomCheckoffDialog`) becomes `message`, holding `failureMessage(key, error)` or `null`; every reset sets `null`; the template becomes `<BaseState v-if="message" type="error" :message="t(message.key)" :reason="message.reason" />`. Only the general branch changes; the field branches stay, so a mapped 400 shows only the field messages and an unmapped one gets `errors.invalid` (R8).

- `RoomFormDialog`, `ApplianceFormDialog`, `OnboardingView.submit`, `ChoreFormDialog`: the existing `else` / "no field errors" branch.
- `ChoreDeleteDialog`: `catch (error)`.
- `RoomDeleteDialog`, `ApplianceDeleteDialog`: the `else` branch uses `failureMessage`; the 409 branch keeps the reload, and only when the reload fails sets `{ key, reason: reasonOfStatus(chores.errorStatus) }` (R9).
- `RoomCheckoffDialog.save`: `error.value = failureMessage("today.room.error.save", failure)` (the ref keeps its name, so the dialog grows only by the load reason); the alert shows `{{ t(error.key) }} {{ t(error.reason) }}`. `failure instanceof ApiError && failure.fields?.minutes` becomes `failure?.fields?.minutes`, so the `ApiError` import is replaced by the `apiErrors.js` one.
- `TodayView`: the `ApiError` import is replaced by `apiErrors.js`; `onRecord`'s `catch` keeps the 409 info branch (`error?.status === 409`) and uses `failureMessage("today.error.complete", error)` otherwise; `onUndo` gets `catch (error)` and `failureMessage("today.error.undo", error)` (a failed `undoAll` rejects with a plain `Error`, so `server`). The alert shows `{{ t(message.key) }} {{ message.reason && t(message.reason) }}` (info messages have no reason).
- `SettingsView`: `generalError` (boolean) becomes `saveReason` (`null` or `reasonOf(error)`); the alert (`v-if="saveReason"`) shows the save sentence and `t(saveReason)`.
- `LanguageSwitcher`: a `reason` ref (`null`) set to `reasonOf(error)` in the `catch` before `saveFailed` turns true; the snackbar shows the language sentence and `reason && t(reason)`, so `t` never gets `null`.
- `SignInView`:

```javascript
} catch (error) {
  // The profile request fails with an ApiError; the popup with a Firebase code, shown as before.
  message.value =
    error instanceof ApiError
      ? failureMessage("auth.error.profile", error)
      : { key: signInErrorKey(error) };
}
```

### Step 6. Tests, lint, sizes

Update the tests below, run the commands, then `wc -l` the three size-ruled files: each at most about 5 lines over its current count (212, 232, 249).

## Interfaces and data

- `apiErrors.js`: `reasonOfStatus(status: number | null) → string`, `reasonOf(failure: unknown) → string`, `failureMessage(key, failure) → { type: "error", key, reason }`, `REASONS` (seven names).
- `BaseState`: new optional prop `reason` (a translation key).
- `useHouseholdStore`: new `errorStatus` (number or `null`).
- Translations: new feature `errors` (7 keys), new `auth.error.profile`, 14 existing sentences shortened.
- No API, data model, configuration or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/apiErrors.spec.js` | `it.each` over `ApiError` 0, 400, 401, 403, 404, 409, 500, 418 and a plain `Error` → the expected key | R1 | new |
| T2 | same | every name in `REASONS` has a non-empty sentence in `errors/ro.json` and `errors/en.json` | R2 | new |
| T3 | `views/__tests__/RoomsView.spec.js` | rooms load 403 → the alert is `rooms.error.load` + `errors.forbidden` | R3 | new |
| T4 | `views/__tests__/RoomView.spec.js` | room rename 404 → dialog shows `rooms.form.error.save` + `errors.notFound` | R4 | new |
| T5 | same | chore create 500 → dialog shows `rooms.chore.form.error.save` + `errors.server` | R5 | new |
| T6 | `views/__tests__/TodayView.spec.js` | Done rejects `ApiError(0)` → message is `today.error.complete` + `errors.network` | R6 | new |
| T7 | `views/__tests__/SettingsView.spec.js` | save rejects 401 → `save-error` shows `saveError` + `errors.session` | R7 | new |
| T8 | `views/__tests__/RoomsView.spec.js` | room create 400 with `fields.type` → dialog shows `rooms.form.error.save` + `errors.invalid` | R8 | new |
| T9 | `views/__tests__/RoomView.spec.js:162` | rename 400 with `fields.name`: also asserts the `errors.invalid` text is absent | R8 | existing, one assertion added |
| T10 | `views/__tests__/TodayView.spec.js` (409 test) | still exactly `alreadyRecorded.today`, no conflict sentence | R9 | existing, unchanged |
| T11 | `views/__tests__/RoomsView.spec.js:128` | load 500 with `"internal secret detail"`: alert is `rooms.error.load` + `errors.server`, secret absent | R3, R10 | existing, expectation changed |

Existing exact-text expectations change because the shown text now has the reason (TEST-7: R3–R7 change them), each to the place sentence, a space and the reason sentence: `RoomsView.spec.js:134` (T11), `TodayView.spec.js:194, 215, 239, 248, 666` (`room-error`), `App.spec.js:255` (household set to `error` without a status → `errors.server`), `SignInView.spec.js:109` (now `auth.error.profile` + `errors.server`), and `OnboardingView.spec.js:132`, whose `toContain` runs on an array of alert texts, so it matches whole elements (→ `onboarding.error.create` + `errors.conflict`). The other `toContain` expectations run on a string (`textContent`, `text()`) and stay, among them the delete-dialog ones (`RoomView.spec.js` 441, 688, 828). `household.spec.js:38` (the failed load): add `expect(store.errorStatus)` for the status it rejects with.

Commands: `npm --prefix web run test:unit -- --run` and `npm --prefix web run lint` (only the web part changes; the API suite need not run again); `npm --prefix web run build`; `wc -l web/src/views/TodayView.vue web/src/components/RoomCheckoffDialog.vue web/src/views/SettingsView.vue` (at most about 217, 237, 254).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | a 401 shows the session sentence only, without sign-out or redirect (out of scope) | follow-up `session-expired-redirect` |

`TD-today-room-checkoff-F1` and `TD-member-settings-ui-F1` stay open with new line counts, recorded in `tech-debt.md` by task-development.

## Size

- Production code: about 120 changed lines in 18 code files (1 new), plus 14 locale files (2 new, about 70 lines); new runtime dependencies: none
- Increment budget: lines fit; files do not (18 code files, accepted by the user in the scope, 2026-12-08)

## Risks

- `t()` on a missing key shows the key: T2 and `locales.spec.js` cover the reason keys; Step 2's key list covers the shortened ones.
- The 401 sentence says "sign in again" while the app keeps the user on the page: accepted by the scope; `session-expired-redirect` follows.
- A 409 has several causes per route: the sentence stays generic, as the scope says.
- `plan.undoAll` rejects with a plain `Error` when any delete fails, so a failed room Undo always shows the server sentence, even offline: accepted (its rejection and `plan.spec.js:194` stay); a single Undo gets the real reason.
- The three size-ruled files grow slightly: checked with `wc -l` in Step 6; the splits stay with their TD entries.

## Changes since the previous version

None (version 1).
