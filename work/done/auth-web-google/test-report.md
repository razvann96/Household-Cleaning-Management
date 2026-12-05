---
task: auth-web-google
artifact: test-report
round: 1
tested_commit: c9ed1d9
verdict: pass            # pass | fail
---

# Test report: auth-web-google, round 1

## Environment

- Node.js 24.15.0, Temurin JDK 21.0.13.1, Windows 11 Pro (10.0.26300); Firestore and Auth emulators (in memory, no import/export) for `demo-household-cleaning`, seeded with `run seed:catalog` and `run seed`; Chromium through Playwright; temporary `api/.env` and `web/.env.local` from the examples (`VITE_DEMO_HOUSEHOLD_ID=demo-apartment`), deleted afterwards

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), build ok, lint no problems (API and web)
- Web: 71 passed, 0 failed, 0 skipped (17 files); API: 50 passed, 0 failed, 0 skipped

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`firebase.spec.js`, 3 cases) | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes (plus the round 2 test: sign-out fails too) | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes (`guard.spec.js`, 3 cases) | pass |
| T9 | yes (moved to `redirect.spec.js`, 5 cases) | pass |
| T10 | yes | pass |
| T11 | yes | pass |
| T12 | yes | pass |
| T13 | yes (plus the round 2 test: sign-out fails) | pass |
| T14 | yes (`App.spec.js`, existing tests) | pass |
| T15 | yes (`locales.spec.js` covers `auth`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E2, E12 | pass |
| R2 | T2, T3, E3, E5 | pass |
| R3 | T4, T5, T12, E10 | pass |
| R4 | T6, T7, E4 | pass |
| R5 | T11, E1, E2 | pass |
| R6 | T8, T10, E1, E3, E4, E5 | pass |
| R7 | T9, E9 | pass |
| R8 | T13, E5, E7, E8, E11 | pass |
| R9 | E3, E11 (`.env.example` used as is; the README part is task-doc-updates' work, see Known issues) | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Signed out, open `/rooms` | `/sign-in?redirect=/rooms`, Romanian texts, no navigation | as expected; "Autentificare", "Continuă cu Google", language switcher | pass |
| E2 | Press the Google button, close the popup | emulator popup; translated error, stays on `/sign-in` | popup on `http://127.0.0.1:9099/emulator/auth/handler…`; after a few seconds (Firebase's closed-popup check) "Fereastra Google s-a închis sau a fost blocată…" in `role="alert"`, URL unchanged | pass |
| E3 | Popup, "Add new account", `demo-apartment-1@example.com`; after a sign-out, sign in again choosing that account | `PUT /api/me` 2xx; lands on `/rooms` with 7 room cards | uid stays `demo-apartment-1`, `PUT /api/me` 200. First time: landed on `/` because Vite's first-run dependency optimizer reloaded the page (see Known issues). Second time: `/rooms` with 7 cards | pass |
| E4 | Reload `/rooms`; watch `/api/*` requests; open a room; switch to EN | stays on `/rooms`; every API call has `Authorization: Bearer …` | stays; the 3 API calls per load carry `Bearer eyJ…`; `/rooms/bathroom` shows appliances and chores; English texts | pass |
| E5 | Press sign-out (desktop); then open `/rooms` | `/sign-in`, no navigation; `/rooms` redirects | `/sign-in`, no nav links; `/sign-in?redirect=/rooms` | pass |
| E6 | 360 × 740 viewport, signed in, on a room page | app bar fits: name, sign-out, switcher; no horizontal scroll | title and name truncated, "Ieșire" (44 px high) and RO/EN visible; page width 345 px, no overflow | pass |
| E7 | 360 px, `auth.signOut` forced to reject (patched in the page) then sign-out | translated message above the bottom navigation, route kept | snackbar y 620–668, bottom navigation from y 676 (no overlap); `role="status"`, `aria-live="polite"`, "Ieșirea nu a reușit. Încearcă din nou."; route still `/rooms/bathroom` | pass |
| E8 | Signed in, open `/sign-in?redirect=//evil.example` | Today | `/` | pass |
| E9 | Signed out, `/sign-in?redirect=//evil.example` and `?redirect=/\evil.example`, sign in | Today both times | `/` both times | pass |
| E10 | API stopped, sign in through the popup; then reload | `auth.error.failed`, signed out, stays signed out | `PUT /api/me` 502; "Autentificarea nu a reușit. Încearcă din nou."; no sign-out button; after reload still `/sign-in?redirect=/rooms` | pass |
| E11 | Re-run `run seed`, sign in choosing the existing account | the member's name in the navigation | "Varvara Gavrila" in the sidebar | pass |
| E12 | `npm --prefix web run build` with the emulator host in `.env.local`, `preview`, press the Google button on `http://localhost:4173/sign-in` | popup to `demo-household-cleaning.firebaseapp.com`, never the emulator | popup request to `https://demo-household-cleaning.firebaseapp.com/__/auth/handler…`, no request to `127.0.0.1:9099`; generic translated error. `127.0.0.1:9099` is in 2 `dist` chunks (inlined `VITE_*`, expected by the plan) | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| Auth emulator: the first sign-in as a seeded member through "Add new account" with the display-name field left blank removes the seeded name from the Auth user, and `PUT /api/me` then stores `displayName: null` in the profile; the navigation shows the e-mail. The README step (R9) should say to type the member's name in the popup, or to run `run seed` again after the first sign-in. Emulator only | low |
| Development only: right after a clean install, Vite's dependency optimizer reloads the page the first time a lazily loaded page (Rooms, Room) opens; a sign-in at that moment lands on Today instead of the redirect target. Later sign-ins land correctly | low |

## Decision

pass: continue with task-gitops.
