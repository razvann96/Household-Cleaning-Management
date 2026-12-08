---
task: validation-messages
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: validation-messages

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Reason module"

- Commit: `3adcc02` feat(web): map failed requests to reason keys
- Changes: `web/src/apiErrors.js`: new; `BY_STATUS` Map, `REASONS`, `reasonOfStatus`, `reasonOf`, `failureMessage`, as in the plan
- Decisions: none
- Tests: T1 `web/src/__tests__/apiErrors.spec.js`: `it.each` over `ApiError` 0, 400, 401, 403, 404, 409, 500, 418 and a plain `Error` → the expected key
- Review focus: `null`/unknown status → `server` through `??`; the Map ignores inherited keys
- Deviation from the plan: none

## Increment 2: plan step "2. Reason sentences"

- Commit: `e13f72c` feat(web): add reason sentences for failed requests
- Changes: `locales/errors/{ro,en}.json`: new, the seven sentences of the plan's table; `locales/auth/{ro,en}.json`: `auth.error.profile`; `locales/{rooms,onboarding,pages,today}/{ro,en}.json`: the 14 listed sentences lose their "try again" tail (7 rooms, 3 onboarding, 1 pages, 3 today per language)
- Decisions: the tails were removed with one regex anchored on `. <tail>."`, so the `retry` button labels ("Try again", no period before) stay; the count matched the plan's list (14 per language)
- Tests: T2 same file: every name in `REASONS` has a non-empty sentence in both files; `locales.spec.js` covers the new `errors` feature's key parity
- Review focus: the shortened sentences still read as full sentences; `auth.error.popup`/`failed`/`signOut` unchanged
- Deviation from the plan: none. Critique note: the locale files are 12 (2 new, 10 modified), not 14 as the plan's Size section says

## Increment 3: plan step "3. BaseState and the household store"

- Commit: `0bc7251` feat(web): add a reason to BaseState and the profile load status
- Changes: `components/BaseState.vue`: `reason` prop (a key), `text` appends `t(reason)` when set; `stores/household.js`: `errorStatus`, reset on success, `ApiError` status or `null` on failure, returned
- Decisions: none
- Tests: `stores/__tests__/household.spec.js` (failed-load test): asserts `errorStatus` 500 after the failure and `null` after the reload
- Review focus: an empty or absent `reason` keeps the old text exactly (all non-error `BaseState` uses)
- Deviation from the plan: the plan named only the failure assertion; the `null` after the successful reload was added as well (one line)

## Increment 4: plan step "4. Load errors (R3)"

- Commit: `d46734e` feat(web): say why a page or section could not be loaded
- Changes: `App.vue`, `RoomsView.vue`, `TodayView.vue`, `RoomCheckoffDialog.vue`, `SettingsView.vue`: `:reason="reasonOfStatus(<store>.errorStatus)"`; `RoomView.vue`: computed `failReason` (rooms status if rooms failed, else chores); `OnboardingView.vue`: `loadReason` ref set with `reasonOf(error)` in the templates `catch`
- Decisions: `loadReason` starts as `""` (not `null`) so it matches the prop's String type
- Tests: T3 `RoomsView.spec.js`: rooms load 403 → `rooms.error.load` + `errors.forbidden`; T11 same file: the 500 test now expects the load sentence + `errors.server`, secret still absent; `TodayView.spec.js` load test and `App.spec.js:255` (state set to `error` without a status → `errors.server`) updated to the new text
- Review focus: `RoomView` picks the rooms reason first when both stores failed
- Deviation from the plan: none

## Increment 5: plan step "5. Write errors (R4–R8)" and "6. Tests, lint, sizes"

- Commit: `839eb06` feat(web): say why a save, delete or sign-in failed
- Changes:
  - `RoomFormDialog`, `ApplianceFormDialog`, `ChoreFormDialog`, `ChoreDeleteDialog`, `OnboardingView`: `errorKey` → `message` (`failureMessage(key, error)` or `null`); template passes `t(message.key)` and `message.reason`; `ChoreDeleteDialog` gets `catch (error)`
  - `RoomDeleteDialog`, `ApplianceDeleteDialog`: same; the 409 reload failure sets `{ type: "error", key, reason: reasonOfStatus(chores.errorStatus) }`
  - `RoomCheckoffDialog`: `error` holds `failureMessage(...)`; alert shows `t(error.key) t(error.reason)`; `failure?.fields?.minutes` replaces the `ApiError` check, so the `ApiError` import goes
  - `TodayView`: `ApiError` import replaced; 409 test is `error?.status === 409`; Done/Undo errors use `failureMessage`; alert appends `message.reason && t(message.reason)`
  - `SettingsView`: `generalError` → `saveReason` (`null` or `reasonOf(error)`); alert shows the save sentence and `t(saveReason)`
  - `LanguageSwitcher`: `reason` ref set before `saveFailed`; snackbar appends `reason && t(reason)`
  - `SignInView`: `message` is `failureMessage("auth.error.profile", error)` for an `ApiError`, `{ key: signInErrorKey(error) }` otherwise
- Decisions: trailing comments on the general branches ("409, 404, other 400s, network") moved to their own line above, to keep lines short after the longer call; the delete-dialog reload object has `type: "error"` (critique suggestion); `REASONS` kept exported as the plan says
- Tests: T4 `RoomView.spec.js`: rename 404 → `rooms.form.error.save` + `errors.notFound`; T5 same file: chore create 500 → `rooms.chore.form.error.save` + `errors.server`, API text absent; T6 `TodayView.spec.js`: Done rejects `ApiError(0)` → `today.error.complete` + `errors.network`; T7 `SettingsView.spec.js`: save 401 → `save-error` is `saveError` + `errors.session`; T8 `RoomsView.spec.js`: create 400 with `fields.type` → `rooms.form.error.save` + `errors.invalid`; T9 `RoomView.spec.js` rename 400 with `fields.name`: `errors.invalid` absent; T10 (`TodayView` 409 → exactly `alreadyRecorded.today`) unchanged and passing. Exact-text expectations changed as listed in the plan: `TodayView.spec.js` Done, Undo (×2) and `room-error`; `SignInView.spec.js` (now `auth.error.profile` + `errors.server`, test renamed to say so); `OnboardingView.spec.js` (`onboarding.error.create` + `errors.conflict`)
- Review focus: the R9 branches (409 on plain deletes, 409 on completion, 404 in the stores) are untouched; `failure?.fields?.minutes` now also matches a non-`ApiError` with `fields`, which no code throws; `undoAll` rejects with a plain `Error`, so a failed room Undo always shows `errors.server` (plan risk)
- Deviation from the plan: size: the plan estimated about 120 changed lines; the 18 production files (`git diff --numstat main...HEAD`, without tests and locales) have 200 added and 67 removed lines, still within the 300-line budget. Step 6 has no commit of its own: its test updates belong to the steps whose behavior changed them (GIT-3: the suite passes after every commit)

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 211 passed, 0 failed (26 files) |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built (the existing chunk-size warning only) |
| sizes: line counts | `TodayView.vue` 216 (≤ 217), `RoomCheckoffDialog.vue` 236 (≤ 237), `SettingsView.vue` 251 (≤ 254) |

The API suite was not run: no file in `api/` changed (plan).

## Notes for testing

- Production code: 18 files (1 new), 200 added and 67 removed lines; 12 locale files (2 new).
- Start the API and web app (`AGENTS.md` start) with the emulators. To see each reason: stop the API (network → "could not be reached"), send an invalid value past the client checks (invalid), let the ID token expire or remove it (session), open another household's room ID (forbidden/not found), add an appliance type the room already has from a stale page (conflict), make the API answer 500 (server).
- Check both languages with the switcher; each message is the place's sentence followed by the reason.
- A 401 only shows the session sentence; sign-out and redirect come with `session-expired-redirect`.
