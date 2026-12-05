---
task: auth-web-google
artifact: pr
branch: auth-web-google
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/11
---

# feat(auth-web-google): Google sign-in in the web app

## Summary

Users sign in with Google (the Auth emulator popup in development). The web app sends the user's Firebase ID token on every API call and creates or refreshes the profile with `PUT /api/me`, so a demo member sees their household's Rooms pages again instead of a 401 error (closes KI-auth-api-1). Users can sign out from the navigation.

## Changes

- New runtime dependency `firebase` ^13.4.0, Authentication only (`web/package.json`, `web/package-lock.json`).
- `web/src/firebase.js`: lazy `getAppAuth()`, which connects to the Auth emulator only in development when `VITE_FIREBASE_AUTH_EMULATOR_HOST` is set; a production build drops that branch.
- `web/src/stores/auth.js`: Pinia store with `user` (`uid`, `displayName`, `email`), `ready`, `init()` (resolves on the first auth state), `signIn()` (popup, then `PUT /api/me`; if that fails, the user is signed out again) and `signOut()`.
- `web/src/api/http.js`: adds `Authorization: Bearer <ID token>` to every request while signed in (the token is never stored); a token failure becomes `ApiError(0)`; new `put()`; fixes the stale proxy comment (TD-web-foundation-F1).
- `web/src/router/index.js`, `web/src/router/redirect.js`: public `/sign-in` route, `requiresAuth` on Today, Rooms, Room, History and Settings, an `authGuard` that waits for the first auth state, and `safeRedirect`, which follows only internal paths (blocks `//host` and `/\host`).
- `web/src/views/SignInView.vue`: "Continue with Google" button, translated errors for a closed or blocked popup and for a failed sign-in, language switcher.
- `web/src/App.vue`, `web/src/components/AppNavigation.vue`: the navigation appears only for a signed-in user, and shows their name and a sign-out button (desktop and mobile); a failed sign-out shows a translated snackbar.
- `web/src/i18n/locales/auth/{ro,en}.json`: Romanian and English texts; `web/.env.example`: the `VITE_FIREBASE_*` variables and the emulator host.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Results: web 71 passed (17 files), API 50 passed; build ok, lint without problems.

Manual checks (as verified in task-testing):

1. Create `web/.env.local` from `web/.env.example` with `VITE_DEMO_HOUSEHOLD_ID=demo-apartment`. Start the emulators, seed them, then start the API and `npm --prefix web run dev`.
2. Open `/rooms`: it redirects to `/sign-in?redirect=/rooms`. Close the popup: a translated error appears.
3. Sign in through the emulator popup with "Add new account" and `demo-apartment-1@example.com` (type the member's name): the app opens `/rooms` with 7 room cards and shows the member's name in the navigation. Every `/api/*` request carries `Authorization: Bearer …`, and a reload stays on the page.
4. Sign out: the app opens `/sign-in`, and `/rooms` redirects there again. `/sign-in?redirect=//evil.example` lands on Today.
5. With the API stopped, sign-in shows "Autentificarea nu a reușit…" and the user stays signed out.
6. Production build: `npm --prefix web run build` and `npm --prefix web run preview`, then press the Google button. The popup goes to `demo-household-cleaning.firebaseapp.com` and never to the emulator.
7. At a 360 px width, the app bar fits the name, the sign-out button and the language switcher.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 2 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None new. `VITE_DEMO_HOUSEHOLD_ID` stays (TD-rooms-chores-views-1, removed by `onboarding-ui`). Closes TD-web-foundation-F1 and KI-auth-api-1.

## Follow-ups

- onboarding-ui: take the household from the profile instead of `VITE_DEMO_HOUSEHOLD_ID`.
- deploy: set up the real Firebase project and Google OAuth.
