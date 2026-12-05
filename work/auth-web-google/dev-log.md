---
task: auth-web-google
artifact: dev-log
plan_version: 2
round: 2                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: auth-web-google

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Dependency and `firebase.js`"

- Commit: `710d064` feat(auth-web-google): add firebase auth with lazy init and dev-only emulator
- Changes: `web/package.json`, `web/package-lock.json`: `firebase@^13.4.0`; `web/src/firebase.js`: `firebaseOptions(env)`, `emulatorUrl(env)`, lazy `getAppAuth()` with the literal `import.meta.env.DEV` branch around `connectAuthEmulator`
- Decisions: none
- Tests: T1 (`firebase.spec.js`, `it.each`): dev with host gives `http://127.0.0.1:9099`; `DEV: false` with host and dev with a blank host give `null`
- Review focus: the emulator branch must be dropped from a production build (manual check in the plan's Tests)
- Deviation from the plan: none

## Increment 2: plan step "2. Auth store"

- Commit: `d8e1669` feat(auth-web-google): add auth store with popup sign-in and profile upsert
- Changes: `web/src/stores/auth.js`: `useAuthStore` (`user`, `ready`, `init`, `signIn`, `signOut`), `pickUser` copies `uid`, `displayName`, `email`; `web/src/api/http.js`: `put` export (one line)
- Decisions: none
- Tests: T2 (two concurrent `init()` calls register one listener; plain user, `ready`); T3 (`signOut` calls Firebase and clears `user`); T4 (`signInWithPopup` before `put("/me")`, no sign-out); T5 (`put` rejects with `ApiError(500)`: `signIn` rejects, Firebase `signOut` called, `user` null)
- Review focus: `firstState` inside the setup function (one promise per Pinia); `signIn` signs out when `PUT /me` fails (R3)
- Deviation from the plan: `put` was added in this commit instead of Step 3, because the store imports it; impact: none, Step 3 adds the token only

## Increment 3: plan step "3. `http.js`"

- Commit: `b49d769` feat(auth-web-google): send the firebase id token with every api request
- Changes: `web/src/api/http.js`: imports `getAppAuth`; reads `currentUser.getIdToken()` inside the `try` around `fetch` and sets `Authorization: Bearer`; comment fix (TD-web-foundation-F1)
- Decisions: none
- Tests: T6 (signed in: `Bearer tok`; signed out: no header); T7 (`getIdToken` rejects: `ApiError` status 0 and `fetch` not called). `http.spec.js` now mocks `@/firebase.js`
- Review focus: the token is never stored or logged; a token failure becomes `ApiError(0)`
- Deviation from the plan: none

## Increment 4: plan steps "4. Router" and "5. Sign-in page" (and the locale files of Step 7)

- Commit: `da38c73` feat(auth-web-google): add sign-in page and route guard with safe redirect
- Changes: `web/src/router/index.js`: `/sign-in` route, `requiresAuth` on `today`, `rooms`, `room`, `history`, `settings`, exported `safeRedirect` and `authGuard`, `router.beforeEach(authGuard)`; `web/src/views/SignInView.vue`: Google button (`data-testid="google-sign-in"`, `size="large"`, `:loading`), `signInErrorKey`, error in `BaseState type="error"`, `LanguageSwitcher`; `web/src/i18n/locales/auth/{ro,en}.json`: the plan's texts
- Decisions: the sign-in button uses `color="primary"`; the specs mount through a render function with `RouterView` (no runtime template compiler)
- Tests: T8 (`guard.spec.js`: signed out `/rooms` goes to `/sign-in?redirect=/rooms`; signed in stays on `/rooms`; signed in `/sign-in` goes to `/`); T9 (`safeRedirect` keeps `/rooms`, replaces `//evil.example`, `/\evil.example`, `https://evil.example`, `["/a"]`, `undefined` with `/`); T10–T12 (`SignInView.spec.js`: success lands on `/rooms`; popup closed shows `auth.error.popup` in `role="alert"`; `ApiError(500)` from `put` shows `auth.error.failed`, never the API message). The fake `signInWithPopup` calls the stored auth listener with the user (critique round 2 suggestion)
- Review focus: `safeRedirect` (open redirect, R7); the guard awaits `init()` on every navigation; the specs activate Pinia before the first navigation, as `main.js` does (Pinia before the router)
- Deviation from the plan: Steps 4 and 5 share one commit, and the `auth` locale files moved here from Step 7: the route imports `SignInView.vue` and the view imports `safeRedirect` from the router, so neither builds alone; impact: one larger commit

## Increment 5: plan step "6. Shell and navigation"

- Commit: `e37a09a` feat(auth-web-google): show the user and a sign-out button in the navigation
- Changes: `web/src/App.vue`: `AppNavigation` only when `auth.user` is set and the route is not `sign-in`; `web/src/components/AppNavigation.vue`: `userName` (display name, else email), `signOut()` then `router.push({ name: "sign-in" })`, name and `data-testid="sign-out"` button in the drawer's `#append` and in the mobile app bar (`.user-name` max width 6rem); 150 lines
- Decisions: the sign-out buttons have `min-height="44"` (VUE-6)
- Tests: T13 (signed in, the sidebar shows "Ana"; a click on `sign-out` lands on `sign-in`, the sidebar disappears, the heading is `auth.title`); T14 (`mountApp` sets `useAuthStore(pinia).user` before mounting; the file mocks `@/firebase.js` and `firebase/auth`; assertions unchanged)
- Review focus: the 360 px app bar (name, button and switcher); T10 and T13 wait for the lazily loaded route with `vi.waitFor`
- Deviation from the plan: none

## Increment 6: plan step "7. Texts and configuration" (`.env.example`)

- Commit: `3163072` chore(auth-web-google): document firebase web configuration in env example
- Changes: `web/.env.example`: stale comment replaced, `VITE_DEMO_HOUSEHOLD_ID=` kept (TD-rooms-chores-views-1), the plan's `VITE_FIREBASE_*` block added
- Decisions: none
- Tests: none (configuration)
- Review focus: none
- Deviation from the plan: none (the locale files went into Increment 4)

## Increment 7: review finding F3 (compensating sign-out error)

- Commit: `237ea67` fix(auth-web-google): keep the profile error when the compensating sign-out fails
- Changes: `web/src/stores/auth.js`: in `signIn`, the compensating `signOut()` has its own `try`; when it rejects, `user` is cleared locally and the `PUT /me` error is rethrown
- Decisions: the local `user` is cleared even though Firebase may still hold a session, so the UI never shows a user without a profile (R3); the next reload asks Firebase again
- Tests: `auth.spec.js` "signIn keeps the profile error and clears the user when the sign-out fails too": `put` and Firebase `signOut` both reject; `signIn` rejects with `ApiError`, `user` is null
- Review focus: the swallowed sign-out error (deliberate: the profile error is the one the caller translates)
- Deviation from the plan: none

## Increment 8: review finding F2 (`safeRedirect` module)

- Commit: `872e144` refactor(auth-web-google): move safeRedirect to its own router module
- Changes: `web/src/router/redirect.js` (new): `safeRedirect`, unchanged; `web/src/router/index.js`: function removed; `web/src/views/SignInView.vue`: imports from `@/router/redirect.js`, so the view no longer depends on the router instance
- Decisions: none
- Tests: T9 moved unchanged from `guard.spec.js` to `router/__tests__/redirect.spec.js`
- Review focus: none (move only)
- Deviation from the plan: none

## Increment 9: review finding F1 (sign-out failure)

- Commit: `e058321` fix(auth-web-google): show a translated message when signing out fails
- Changes: `web/src/components/AppNavigation.vue`: `signOut()` catches a rejected `auth.signOut()`, sets `signOutFailed` and stays on the page; a `v-snackbar` (`color="error"`, `data-testid="sign-out-error"`) shows `auth.error.signOut`, in both layouts; 166 lines; `web/src/i18n/locales/auth/{ro,en}.json`: `auth.error.signOut`; `web/vitest.setup.js`: stubs `visualViewport`, which jsdom lacks and Vuetify overlays read
- Decisions: a snackbar instead of an inline `BaseState`, because the 360 px app bar has no room for a message
- Tests: `App.spec.js` "keeps the user on the page and shows a translated message when signing out fails": Firebase `signOut` rejects; the message appears in the document body (the snackbar is teleported), the route stays `rooms`, the sidebar still shows "Ana"
- Review focus: `AppNavigation.vue` is now 166 lines (VUE-1); the snackbar's live region on a phone (task-testing)
- Deviation from the plan: none

## Size

8 code files, 266 changed lines after round 2 (`firebase.js` 34, `stores/auth.js` 57, `http.js` 12, router 26, `router/redirect.js` 9, `SignInView.vue` 61, `AppNavigation.vue` 58, `App.vue` 9); data and configuration: 2 locale files and `.env.example` (36 lines), `package.json` (1 line). One new runtime dependency: `firebase`.

## Commands

| Command | Result |
| --- | --- |
| install: `npm --prefix web ci` | ok |
| build: `npm --prefix web run build` | ok |
| test: `npm --prefix web run test:unit -- --run` | 71 passed, 0 failed (17 files), round 2 |
| test: `npm --prefix api test` | 50 passed, 0 failed (round 1; API unchanged in round 2) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

## Notes for testing

- Setup: `web/.env.local` from `web/.env.example`, with `VITE_DEMO_HOUSEHOLD_ID=demo-apartment`; start the emulators, `run seed`, the API and `npm --prefix web run dev`. The plan's Tests section lists both manual checks (sign-in in dev; production build with `build` + `preview` and the popup URL).
- Known limitation for task-doc-updates: rooms and chores data stays in the Pinia stores after sign-out until the next user's pages reload it (plan, Risks). A sign-out in another tab is seen at the next navigation.
