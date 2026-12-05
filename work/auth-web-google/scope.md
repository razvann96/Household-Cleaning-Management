---
task: auth-web-google
artifact: scope
version: 1
status: confirmed          # draft | confirmed (only after the user confirms)
branch: auth-web-google
roadmap_item: auth-web-google
---

# Scope: Google sign-in in the web app

## Goal

A user signs in with Google (the Auth emulator popup in development), the web app sends the user's ID token on every API call and creates or refreshes the profile, so a demo member sees their household's Rooms pages again instead of the 401 error (closes KI-auth-api-1). The user can sign out.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | One module starts the Firebase web app and Auth from `VITE_FIREBASE_*` in `web/.env.local`; connects to the Auth emulator only in development when `VITE_FIREBASE_AUTH_EMULATOR_HOST` is set (SEC-1, VUE-8) | Given the variables, when the app starts in dev, then Auth uses the emulator; a production build never calls `connectAuthEmulator` |
| R2 | A Pinia auth store holds the user (`uid`, `displayName`, `email`), a ready flag set on the first auth state, `signIn()` (`signInWithPopup` + `GoogleAuthProvider`) and `signOut()` (VUE-2, SEC-3) | Given a signed-in Firebase user, then the store exposes it after the first auth state; `signOut()` calls Firebase `signOut` and clears the user |
| R3 | After a successful popup, the store calls `PUT /api/me`; if it fails, the store signs out again and the sign-in page shows a translated error | Given `PUT /api/me` answers 500 or the network fails, when the user signs in, then they stay signed out on the sign-in page with an error message |
| R4 | `http.js` adds `Authorization: Bearer <token>` from `auth.currentUser.getIdToken()` before each request when a user is signed in; no token is stored anywhere (SEC-3, VUE-3); fixes the stale comment (TD-web-foundation-F1) | Given a signed-in user, then every request carries the current token; signed out, no header is sent |
| R5 | A public sign-in page (`/sign-in`) with one "Sign in with Google" button, a translated error for a closed or blocked popup, Romanian and English texts (VUE-5, VUE-6) | Given the popup is closed, then the page shows a translated error and stays on `/sign-in` |
| R6 | All app pages (Today, Rooms, Room, History, Settings) have `meta: { requiresAuth: true }`; one `beforeEach` guard waits for the first auth state, sends a signed-out user to `/sign-in?redirect=<path>`, and a signed-in user on `/sign-in` to Today (VUE-4) | Given a signed-out user opening `/rooms`, then they land on `/sign-in?redirect=/rooms`, and after sign-in on `/rooms`; a reload on `/rooms` while signed in stays there |
| R7 | The redirect target is followed only when it is an internal path (starts with `/`, not `//` or `/\`); otherwise Today (security error case) | Given `?redirect=//evil.example`, when the user signs in, then they land on Today |
| R8 | The navigation shows the signed-in user's name and a sign-out button; signing out returns to `/sign-in` | Given a signed-in user, when they press sign out, then they are on `/sign-in` and protected pages redirect there |
| R9 | `web/.env.example` documents the Firebase web variables and the emulator host; README explains signing in as a demo member (emulator popup, "Add new account", e-mail `demo-apartment-1@example.com`) | Given the seeded emulators and `.env.local` from the example, when a developer signs in as `demo-apartment-1@example.com`, then the Rooms page lists `demo-apartment`'s rooms |

## Out of scope

- The household from the profile (`householdIds`): `VITE_DEMO_HOUSEHOLD_ID` stays (TD-rooms-chores-views-1, `onboarding-ui`).
- A real Firebase project and Google OAuth setup (`deploy`); only the emulator is verified.
- Magic link, e-mail and password, Apple sign-in; `signInWithRedirect` (popup only, SEC-1).
- Using `GET /api/me` data in pages; profile editing (`member-settings-ui`).
- Any API change: `PUT /api/me` and `authenticate` exist (auth-api); the seed needs no change (checked below).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `firebase` 13.4.0 modular SDK (`firebase/app`, `firebase/auth`) | official, tree-shaken, `connectAuthEmulator`; one runtime dependency | own store code for the auth state | chosen |
| VueFire 3.2 (`useCurrentUser`, router helpers) | ready composables | a second runtime dependency (over budget); hides the SEC-3 token flow | rejected |
| `signInWithPopup` | SEC-1; works on localhost and the emulator | blocked popups need an error message | chosen |
| `signInWithRedirect` | better on some mobile browsers | needs the auth domain on the same origin in modern browsers (deploy concern) | rejected for now |
| Token from `getIdToken()` per request in `http.js` | SEC-3; the SDK renews it | one async call per request (cached by the SDK) | chosen |
| Token kept in the store or `localStorage` | simple | breaks SEC-3; stale tokens | rejected |
| Household from `profile.householdIds` now | removes TD-rooms-chores-views-1 | stores and `config.js` too; over the file budget | rejected (user) |

Probe (2026-12-05): in the Auth emulator, a user created with the Admin SDK (`demo-probe-1@example.com`, no provider) and then signed in through `signInWithIdp` with `google.com` and the same e-mail keeps uid `demo-probe-1` and gains the `google.com` provider. So the emulator popup signs in as a seeded demo member.

Sources:

- https://firebase.google.com/docs/auth/web/google-signin
- https://firebase.google.com/docs/emulator-suite/connect_auth
- https://firebase.google.com/docs/auth/web/manage-users
- https://www.npmjs.com/package/firebase
- https://vuefire.vuejs.org/guide/auth.html

## Constraints and assumptions

- One new runtime dependency: `firebase`. The web app uses it only for Authentication (SEC-12); no Firestore client.
- The dev API accepts only emulator tokens (`FIREBASE_AUTH_EMULATOR_HOST`), so dev sign-in goes through the emulator; with a `demo-` project the API key can be any string.
- Tests mock `firebase/auth` (TEST-5); the redirect check (R7) and the PUT failure (R3) each get a test.
- The not-found page stays public.

## Impact

- Code areas touched: new `web/src/firebase.js` (or similar), new `web/src/stores/auth.js`, new `web/src/views/SignInView.vue`, `web/src/router/index.js`, `web/src/api/http.js`, `web/src/components/AppNavigation.vue`, `web/src/main.js` or `App.vue`, `web/src/i18n/locales/auth/{ro,en}.json`, `web/.env.example`, README.
- Blast radius: medium. Every page now needs a signed-in user; existing view and router tests need a signed-in auth state (TEST-7: requirement changed by R6).
- Increment budget: fits (about 9 production files, about 250 lines, one runtime dependency).

## Split and placeholders

Not needed.

## Follow-ups

- None new. `onboarding-ui` replaces `VITE_DEMO_HOUSEHOLD_ID`; `deploy` sets up the real project and Google OAuth.

## Open questions

- None
