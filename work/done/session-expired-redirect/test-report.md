---
task: session-expired-redirect
artifact: test-report
round: 1
tested_commit: abcd98c
verdict: pass            # pass | fail
---

# Test report: session-expired-redirect, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro, OpenJDK 21.0.13.1; Firebase emulators (Firestore, Auth, Storage) in memory, project `demo-household-cleaning`, after `seed:catalog` and `seed`; API (`node src/server.js`) and Vite dev server started with explicit environment as in `web/playwright.config.js` (no `.env` files); Chromium through the Playwright browser tool
- No code change after the reviewed commit `0a162e8` (`git diff 0a162e8 HEAD -- . ':!work'` empty)

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build: success
- API: 251 passed, 0 failed, 0 skipped; web: 398 passed, 0 failed, 0 skipped (53 files); lint: no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`auth.spec.js` "marks a sign-out it did not ask for as an ended session…") | pass |
| T2 | yes ("signOut does not mark an ended session when Firebase reports the sign-out before it resolves") | pass |
| T3 | yes ("endSession signs out of Firebase only, without removing this device") | pass |
| T3b | yes ("ignores a 401 from signOut's own device removal") | pass |
| T4 | yes (`sessionExit.spec.js` "signs out once and opens sign-in … for several 401s") | pass |
| T5 | yes ("opens sign-in when Firebase reports the session ended, as from another tab") | pass |
| T6 | yes ("ignores a 401 on the sign-in page and a 401 with no user") | pass |
| T7 | yes (`SignInView.spec.js` "shows the signed-out notice only after a sign-out the user did not ask for") | pass |
| T8 | yes (`App.spec.js` "…signing out lands on the sign-in page without the navigation", extended) | pass |
| R7 existing | yes ("lands on the asked-for page after a successful sign-in") | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, T5, E2 | pass |
| R2 | T3, T4, E4 | pass |
| R3 | T3, E4 | pass |
| R4 | T3b, T4, E4 | pass |
| R5 | T6, E5 | pass |
| R6 | T1, T2, T7, T8, E1, E2, E7 | pass |
| R7 | existing SignInView test, E3, E6 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Signed in as `demo-apartment-1` on `/rooms`, press "Ieșire" | `/sign-in` without `redirect`, no notice | `/sign-in`, no `session-ended` alert | pass |
| E2 | Tab 1 on `/rooms/bathroom`; tab 2 on `/rooms` presses "Ieșire" (TEST-8 two-tab check) | tab 1 shows `/sign-in?redirect=/rooms/bathroom` with the RO notice; tab 2 has no notice | tab 1: `/sign-in?redirect=/rooms/bathroom`, "Ai fost deconectat. Conectează-te din nou."; tab 2: `/sign-in`, no notice | pass |
| E3 | Tab 1 from E2: sign in again (account from the emulator list) | back on `/rooms/bathroom`, notice gone | `/rooms/bathroom`, no alert | pass |
| E4 | Signed in on `/rooms/bathroom`; API restarted with `FIREBASE_PROJECT_ID=demo-other-project`, so every token gets a real 401; click "Istoric" | `/sign-in?redirect=/history` with the notice, signed out, one navigation, no push-subscription DELETE | two 401s (`GET …/completions`, `GET …/demo-apartment`), then one navigation to `/sign-in?redirect=/history` with the notice; navigation (and "Ieșire") gone; no `DELETE /api/me/push-subscriptions`; Firebase's stored user for the app (`firebase:authUser:demo-key:[DEFAULT]`) removed; console shows only the 401 network lines | pass |
| E5 | E4 still running (API answers 401): press "Continuă cu Google" and pick the account | `PUT /api/me` 401 shows the profile error; URL stays; no extra sign-out or notice | `PUT /api/me 401`, "Autentificarea nu a reușit: profilul tău nu a putut fi salvat. Sesiunea ta a expirat. Autentifică-te din nou.", URL `/sign-in?redirect=/history`, notice gone, user signed out | pass |
| E6 | API restarted with the right project; sign in | lands on `/history` | `/history` | pass |
| E7 | On `/history` switch to EN, sign out from a second tab | EN notice on `/sign-in?redirect=/history` | "You were signed out. Please sign in again." on `/sign-in?redirect=/history` | pass |

Servers and emulators stopped; the emulators ran in memory, so no data remained; language set back to RO.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| After an API 401 the device's push subscription stays registered until the next sign-out with the button (scope Constraints; not exercised: the dev server has no service worker) | low |
| A 401 during the first navigation (the guard's `GET /me` at load) leaves the target page rendered signed out until the next navigation (plan Risks; not reproduced in this round) | low |

## Decision

Pass: continue with task-gitops.
