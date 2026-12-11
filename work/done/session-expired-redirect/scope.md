---
task: session-expired-redirect
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: session-expired-redirect
roadmap_item: session-expired-redirect
---

# Scope: Go to sign-in when the session ends

## Goal

When the user's session ends while the app is open (a sign-out in another tab, or an API 401), the app goes straight to the sign-in page with a short notice, and after signing in the user is back on the page they were on. Closes KI-auth-web-google-4.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A sign-out seen by the Firebase auth listener while a protected page is open sends the user to sign-in | Given a signed-in user on `/rooms/r1`, when the auth state turns to signed out without the Sign out button, then the app shows `/sign-in?redirect=/rooms/r1` |
| R2 | An API 401 signs the user out locally and sends them to sign-in | Given a signed-in user on `/history`, when an API call answers 401, then Firebase `signOut` runs, `auth.user` is `null` and the app shows `/sign-in?redirect=/history` |
| R3 | The 401 path does not try to unregister the device's push subscription | Given R2, then `forgetThisDevice` is not called |
| R4 | Several 401s at once cause one sign-out and one navigation | Given three calls that answer 401 together, then `signOut` runs once and the router navigates once |
| R5 | A 401 is ignored when nobody is signed in or the user is on sign-in (the profile PUT of `signIn()` keeps its own handling) | Given the sign-in page, when `PUT /me` answers 401, then the page shows its profile error and no extra redirect or sign-out happens |
| R6 | The sign-in page shows a neutral notice after this automatic redirect only | Given R1 or R2, then sign-in shows "Ai fost deconectat. Conectează-te din nou." (EN: "You were signed out. Please sign in again."); after the Sign out button it does not |
| R7 | After signing in, the user lands on the saved page | Given `/sign-in?redirect=/history` after R2, when the user signs in, then the app shows `/history` (existing `safeRedirect`) |

## Out of scope

- Unregistering the push device on a 401 (a stale device entry may stay, see Constraints).
- A sign-in in another tab (already synced by Firebase; the next guard run handles it).
- Retrying the failed request after the new sign-in.
- Token refresh logic: the Firebase SDK already refreshes ID tokens.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `onApiError` listener (as `householdExit.js`) plus a watch on `auth.user` in `App.vue` | reuses the existing hook; `http.js` stays free of store and router imports | two triggers to coordinate | chosen |
| Navigate inside `http.js` on 401 | one place | imports router and store into the HTTP client: a cycle (VUE-3 comment) | rejected |
| `window.location.href = "/sign-in"` (full reload) | simplest, clears all state | loses SPA state, slow, no notice without a query | rejected |
| Rely on the router guard only (current) | no code | the page stays up until the next navigation (KI-auth-web-google-4) | rejected |

Sources:

- https://firebase.google.com/docs/auth/web/auth-state-persistence (local persistence syncs the auth state across tabs)
- https://groups.google.com/g/firebase-talk/c/wgSvjniKPQI (`onAuthStateChanged` fires in every tab)
- https://dev.to/davidbuc/how-to-use-router-inside-axios-interceptors-react-and-vue-5ece (401 interceptor with router)
- https://vueschool.io/lessons/use-axios-intereptors-to-redirect-to-login-page-on-401-unauthorized-response

## Constraints and assumptions

- Firebase Auth uses local (IndexedDB) persistence, so a sign-out in one tab reaches `onAuthStateChanged` in the others.
- The redirect is `route.fullPath`, checked by the existing `safeRedirect`; the guard already adds `redirect` for protected routes.
- After a 401 the device's push entry may stay registered until the next sign-out with the button; recorded as a known issue.
- The existing `household.forget()` and default theme on sign-out (`App.vue` watch) still run.

## Impact

- Code areas touched: `web/src/App.vue`, `web/src/stores/auth.js`, a new `web/src/sessionExit.js` (like `householdExit.js`), `web/src/views/SignInView.vue`, the auth i18n messages (RO, EN).
- Blast radius: low to medium; every page's 401 now leaves the page, so the listener must ignore the cases in R5.
- Increment budget: fits (about 60–90 production lines, 5–6 files, no new dependency).

## Split and placeholders

None.

## Follow-ups

- None

## Open questions

- None
