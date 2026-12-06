---
task: onboarding-ui
artifact: dev-log
plan_version: 2
round: 2                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: onboarding-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

Commit order: steps 1, 2, 3, 8, 6, 4, 5, 7 (see increment 4).

## Increment 1: plan step "1. `http.js`"

- Commit: `accb860` feat(web): add post to the http client
- Changes: `web/src/api/http.js`: `export const post`
- Decisions: none
- Tests: none planned; existing `http.spec.js` covers `request`
- Review focus: none
- Deviation from the plan: none

## Increment 2: plan step "2. Household store"

- Commit: `d1f0d4c` feat(web): add the household store
- Changes: `web/src/stores/household.js`: new setup store with `householdIds`, `state`, `currentId`, `ensureLoaded(uid)`, `create(body)`, as the plan's snippet
- Decisions: comment on `currentId` says why the last ID is current (until `household-invites`)
- Tests: T1 (one `/me` per uid, `currentId` is the last ID, another uid reloads); T2 (500 â†’ `error`, `currentId` null, next call reloads); T3 (`create` posts the body and makes the new ID current; 409 rethrows, `currentId` unchanged)
- Review focus: `ensureLoaded` shares one in-flight promise; a failed load leaves `loadedFor` unset so the next call retries
- Deviation from the plan: none

## Increment 3: plan step "3. Rooms and chores stores"

- Commit: `96610fd` refactor(web): read the household from the household store
- Changes: `web/src/stores/rooms.js`, `chores.js`: `useHouseholdStore().currentId` inside `load()`, new `reset()`; `web/src/config.js` and `web/src/__tests__/config.spec.js` deleted
- Decisions: none
- Tests: T4 (`rooms.spec.js`, `chores.spec.js` seed the household store instead of mocking `config.js`; "no household ID" seeds `[]`; each success test now also checks `reset()`); T14 (`RoomsView.spec.js`, `RoomView.spec.js`, `SignInView.spec.js` seed `["h1"]`); T8 part (`App.spec.js` drops the `config.js` mock: an empty store gives the same "no household" state); T15 (config test deleted)
- Review focus: `SignInView.spec.js` seeding here is temporary; increment 6 replaces it with the planned `/me` answer
- Deviation from the plan: none

## Increment 4: plan step "8. Translations and `.env.example`"

- Commit: `4eb58b9` feat(web): add the onboarding translations and drop the demo household variable
- Changes: `web/src/i18n/locales/onboarding/{ro,en}.json`: the planned keys; `web/.env.example`: variable and comment removed
- Decisions: wording of the texts
- Tests: `locales.spec.js` checks the same keys in both languages
- Review focus: Romanian texts and plural forms
- Deviation from the plan: done before steps 4â€“7. Why: the `/onboarding` route lazily imports `OnboardingView.vue`, which Vite must resolve, and the view needs the keys. Impact: order only

## Increment 5: plan step "6. Onboarding page" (with the route from step 4)

- Commit: `bc3e094` feat(web): add the onboarding page
- Changes: `web/src/views/OnboardingView.vue`: new page (154 lines) as planned; `web/src/router/index.js`: the `/onboarding` route
- Decisions: the form submits through `v-form @submit.prevent` with a `type="submit"` button, so Enter in the field creates too; the back link and the cards have `min-height="44"` (VUE-6); `MAX_NAME_LENGTH` is at the top level of `<script setup>` (critique suggestion)
- Tests: T9 (order Studio, apartment, House with 4/7/11 rooms from ID-ordered data); T10 (blank name â†’ message next to the field, no `post`; `ApiError(400, { name })` â†’ the translated message, not the API text); T11 (`house` in English â†’ body with `templateId`, `locale: "en"`, the `Intl` zone; route `rooms`, `currentId` `h2`, rooms store reset); T12 (409 â†’ `onboarding.error.create`, route stays, `currentId` unchanged); T13 view part (back link to `/rooms` only with a household)
- Review focus: `submit()` error mapping; `reset()` runs only after a successful create; the card's keyboard handlers
- Deviation from the plan: the route line moved here from step 4, so the route and its view land together. Impact: none. T12 matches the alert by text, because Vuetify's text-field message area also has `role="alert"`

## Increment 6: plan step "4. Router"

- Commit: `c54d65b` feat(web): send a user without a household to onboarding
- Changes: `web/src/router/index.js`: the guard loads the profile on protected routes and redirects to onboarding, as the plan's snippet
- Decisions: none
- Tests: T5 (`householdIds: []` â†’ `/rooms` lands on `/onboarding`; a navigation to onboarding stays); T6 (`/me` 500 â†’ stays on `/rooms`); T7 (the two signed-in tests answer `/me` with `["h1"]`); T14 (`SignInView.spec.js` answers `/me` with `["h1"]`, other paths `[]`; the increment-3 seeding is removed)
- Review focus: the guard runs `ensureLoaded` only after the sign-in checks, so `auth.user` is set there
- Deviation from the plan: none

## Increment 7: plan step "5. App shell gate"

- Commit: `326fce5` feat(web): show a profile error with a retry in the app shell
- Changes: `web/src/App.vue`: `showProfileError`, the error state and retry button instead of `RouterView`, `retry()` as the plan's snippet
- Decisions: a local `retrying` ref keeps the gate up and drives `:loading`
- Tests: T8 (store in `error` on `/rooms` â†’ profile error, retry button, navigation, no page heading; retry with `/me` resolved â†’ the Rooms heading)
- Review focus: the forced `router.replace` re-runs the guard on the same path. Open edge: while the gate is up, a navigation link to another protected page also reloads the profile, with `retrying` false, so the gate drops and the current page renders without a household until `/me` answers (the rooms page shows its load error briefly). `App.spec.js` mounts without the guard, so retry-then-redirect to onboarding is first exercised in task-testing
- Deviation from the plan: the plan gated on `state === "error"` and bound `:loading` to `state === "loading"`. During a retry the store is `loading`, so the gate would drop at once: the button with its spinner would vanish and the page would render before the profile was known. `retrying` keeps the gate until the guard decides; a double click still sends one request (the button is loading, and `ensureLoaded` shares the promise). Impact: `App.vue` has 52 changed lines against the plan's ~30: about 10 for `retrying` and its `try`/`finally`, the rest Prettier's line breaks

## Increment 8: plan step "7. Settings"

- Commit: `a9be47d` feat(web): link to a new household from settings
- Changes: `web/src/views/SettingsView.vue`: a section with a `v-btn` to `/onboarding`
- Decisions: `variant="tonal"`, `min-height="44"`
- Tests: T13 Settings part (the link points to `/onboarding` with the translated label); the mount gains a two-route memory router, not the real route table, because the file mocks `http.js` as `{ get }` and the real table imports the stores
- Review focus: none
- Deviation from the plan: none

## Increment 9: review round 1, finding F1

- Commit: `62b233a` fix(web): send one household create while one is pending
- Changes: `web/src/views/OnboardingView.vue`: `submit()` returns at once while `pending` is true
- Decisions: the guard is in `submit()`, not a `disabled` button, so Enter in the field is covered too
- Tests: new in `OnboardingView.spec.js`: `post` stays pending, the form is submitted twice, `post` is called once. Fails without the fix
- Review focus: none
- Deviation from the plan: none

## Increment 10: review round 1, finding F2

- Commit: `2a89d62` fix(web): keep the profile error up while a reload after it is pending
- Changes: `web/src/App.vue`: the `retrying` ref is replaced by `profileFailed`, set by a watch when the store becomes `error` (immediate) and cleared by `router.afterEach` when a navigation ends with the store `loaded`; the gate reads the flag instead of the state; the retry button's `:loading` is `household.state === 'loading'`; `retry()` loses its `try`/`finally`
- Decisions: clearing at the end of a navigation, not when the store becomes `loaded`, also covers the moment between the loaded profile and the guard's redirect (to onboarding or to the clicked link), so the old page never renders in between; it covers the retry's forced `replace` too, which made `retrying` unnecessary. The `afterEach` hook is removed on unmount. While the gate is up, a navigation link now also shows the retry button's spinner, since the store is loading
- Tests: new in `App.spec.js`: store in `error` on `/rooms`; `ensureLoaded` with `/me` pending â†’ store `loading`, the gate stays, no heading; `/me` answers â†’ still no heading; a navigation to `/settings` â†’ the gate drops and the Settings heading shows. Fails without the fix. The existing T8 retry test passes unchanged
- Review focus: the watch and the `afterEach` together; a sign-out keeps the flag, but the next signed-in navigation loads the profile and clears it
- Deviation from the plan: none beyond increment 7's; the plan's gate on the state alone is replaced by the flag

## Size

Production code: 320 added and 20 removed lines in 10 files (9 code files and `.env.example`), plus the 2 locale files. Over the plan's estimate of ~290, mostly in `App.vue` (the error flag, its watch and hook, and Prettier's line breaks). No new dependency.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | round 2: web 82 passed, 0 failed (API unchanged since round 1: 143 passed, 0 failed) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built (the existing chunk-size warning only) |

## Notes for testing

- Start the emulators, run `npm --prefix api run seed:catalog` (the templates) and `npm --prefix api run seed`, then the API and the web app. Remove `VITE_DEMO_HOUSEHOLD_ID` from `web/.env.local` if it is still there; it is no longer read.
- A new Google account in the Auth emulator lands on `/onboarding`; `demo-apartment-1@example.com` lands on its rooms.
- R4: stop the API and reload a protected page â†’ the profile error and the retry button; start the API and press retry.
- The newest household is the current one; an older one is hidden once a newer one exists (scope).
