---
task: session-expired-redirect
artifact: pr
branch: session-expired-redirect
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/60
---

# feat(web): go to sign-in when the session ends

## Summary

When the session ends while the app is open (a sign-out in another tab, or an API 401), the app now goes straight to `/sign-in?redirect=<page>` with a short notice ("Ai fost deconectat. Conectează-te din nou." / "You were signed out. Please sign in again."), and after signing in the user is back on that page. A sign-out with the button shows no notice. Closes KI-auth-web-google-4.

## Changes

- `web/src/stores/auth.js`: new `sessionEnded` flag, set when the Firebase listener reports a sign-out that no `signOut()` call asked for and cleared on the next sign-in; a `leaving` guard while `signOut()` runs (reset in `finally`); new `endSession()` that signs out of Firebase locally without removing the push device and never rejects.
- `web/src/sessionExit.js` (new): `watchSession(router)` turns a 401 (signed in, outside sign-in) into `auth.endSession()` and, when the session ended, replaces a protected page with `/sign-in?redirect=<fullPath>`; follows the `householdExit.js` pattern, so `http.js` still imports no store or router.
- `web/src/App.vue`: registers `watchSession(router)` next to `watchRemoval` and stops it on unmount; the existing sign-out watch (`household.forget()`, default theme) is unchanged.
- `web/src/views/SignInView.vue` and `web/src/i18n/locales/auth/{ro,en}.json`: an info alert while `auth.sessionEnded`, with the `auth.sessionEnded` message in Romanian and English.
- Tests: four new tests in `auth.spec.js`, new `sessionExit.spec.js` (three tests on real routes and guard), one new test in `SignInView.spec.js`, the Sign out test in `App.spec.js` extended.
- Size: production code +99 / -6 lines in 6 files; no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Result in task-testing: API 251 passed, web 398 passed; lint and build clean.

Manual checks (emulators seeded, API and web dev server running):

- Two tabs signed in, one on `/rooms/bathroom`: press "Ieșire" in the other. The first tab shows `/sign-in?redirect=/rooms/bathroom` with the notice; the tab that signed out shows `/sign-in` with no notice. Signing in again returns to `/rooms/bathroom`.
- Signed in on a protected page, restart the API with another `FIREBASE_PROJECT_ID` so every token gets a 401, then navigate: one navigation to `/sign-in?redirect=/history` with the notice, no `DELETE /api/me/push-subscriptions`. Signing in while the API still answers 401 shows the profile error on sign-in, with no extra redirect.
- In English, the notice reads "You were signed out. Please sign in again."

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None. Accepted review nit F1: `sessionExit.spec.js` does not call the stop function `watchSession` returns (harmless: own Pinia per test, `onApiError` mocked).

Known issues to record:

- After an API 401 the device's push subscription stays registered until the next sign-out with the button (low).
- A 401 during the first navigation (the guard's `GET /me` at load) leaves the target page rendered signed out until the next navigation (low).

## Follow-ups

- None
