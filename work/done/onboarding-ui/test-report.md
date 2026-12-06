---
task: onboarding-ui
artifact: test-report
round: 1
tested_commit: 89cbd6b
verdict: pass            # pass | fail
---

# Test report: onboarding-ui, round 1

## Environment

- Node 24.15.0, Windows 11 Pro; Firestore and Auth emulators (local `firebase-tools` from `api/node_modules`, Temurin JDK 21.0.13), project `demo-household-cleaning`, in memory (no import or export)
- Catalog and demo data written by `src/catalog/seed.js` and `src/seed/cli.js`; API on 3000 and Vite dev server on 5173 with the configuration in the process environment (no `.env` files written)
- Browser checks: Playwright (Chromium), 1280 px and 360 px wide

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build: built (the existing chunk-size warning only)
- API: 143 passed, 0 failed, 0 skipped; web: 82 passed, 0 failed, 0 skipped (18 files)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`household.spec.js`, "loads the profile once per user…") | pass |
| T2 | yes (`household.spec.js`, "goes to error, never to no household…") | pass |
| T3 | yes (`household.spec.js`, "creates a household and makes it current…") | pass |
| T4 | yes (`rooms.spec.js`, `chores.spec.js`) | pass |
| T5 | yes (`guard.spec.js`, "sends a signed-in user without a household to onboarding…") | pass |
| T6 | yes (`guard.spec.js`, "keeps the asked-for page, never onboarding…") | pass |
| T7 | yes (`guard.spec.js`, "keeps a signed-in user on the page after a reload", "sends a signed-in user from the sign-in page to today") | pass |
| T8 | yes (`App.spec.js`, "shows the profile error with a retry…", plus the F2 test) | pass |
| T9 | yes (`OnboardingView.spec.js`, "shows the templates from the smallest home…") | pass |
| T10 | yes (`OnboardingView.spec.js`, "shows the name message next to the field…") | pass |
| T11 | yes (`OnboardingView.spec.js`, "creates the chosen template with the language and the time zone…") | pass |
| T12 | yes (`OnboardingView.spec.js`, "shows a translated error and stays…") | pass |
| T13 | yes (`OnboardingView.spec.js`, "links back to Rooms only…"; `SettingsView.spec.js`, "links to onboarding…") | pass |
| T14 | yes (`RoomsView.spec.js`, `RoomView.spec.js`, `SignInView.spec.js`) | pass |
| T15 | removed as planned (`config.js` and `config.spec.js` absent) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E2, E9 | pass |
| R2 | T4, T14, E1 | pass |
| R3 | T5, T7, E10, E11 | pass |
| R4 | T2, T6, T8, E12, E13, E14 | pass |
| R5 | T9, E4 | pass |
| R6 | T10, E5, E15 | pass |
| R7 | T11, E6, E15 | pass |
| R8 | T3, T11, E6, E7, E15 | pass |
| R9 | T3, T12, E8 | pass |
| R10 | T13, E3, E4 | pass |
| R11 | E16 | not verified: `web/.env.example` part passes; the README part is assigned to task-doc-updates (plan, Files). The user chose pass and confirms it after the doc updates |

## Exploratory checks

Temporary data: emulator users "Varvara Gavrila" (demo member of `demo-apartment`, from the seed) and a new Google account `tester-new@example.com`; the households they created.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Demo member opens `/rooms`, no `VITE_DEMO_HOUSEHOLD_ID` anywhere | `demo-apartment`'s rooms | 7 rooms; requests to `/api/households/demo-apartment/…` | pass |
| E2 | Reload `/settings`, then go to onboarding | one `GET /api/me` per page load | one `/me`, then `/catalog/templates` | pass |
| E3 | Settings → "New household" | link to `/onboarding`, ≥ 44 px | `href=/onboarding`, 44 px; opens onboarding | pass |
| E4 | Onboarding with a household, EN then RO | Studio, apartment, House with 4/7/11 rooms; back link to `/rooms` | "Studio 4 rooms", "2–3 room apartment 7 rooms", "House 11 rooms"; "Garsonieră 4 camere", "Apartament cu 2–3 camere 7 camere", "Casă 11 camere"; back link `/rooms` | pass |
| E5 | House chosen by keyboard (Enter); name of spaces → create; 61 characters → Enter | prefill "Casă"; message next to the field, no POST | `aria-pressed=true`, prefill "Casă"; "Numele trebuie să aibă între 1 și 60 de caractere." both times; 0 POSTs | pass |
| E6 | EN, choose House, name "  Test house E5  ", create | body trimmed, `templateId: house`, `locale: en`, browser zone; lands on Rooms | `{ name: "Test house E5", templateId: "house", timezone: "Europe/Bucharest", locale: "en" }`; `/rooms` lists 11 rooms (Pantry, Kids' room…), not the 7 of `demo-apartment` | pass |
| E7 | Reload `/rooms` | the new (newest) household stays current | `/me`, then the new household's ID for the household, rooms and chores; 11 rooms | pass |
| E8 | Fill to 10 owned households through `http.js`, then Settings → New household → Studio → create; then the back link | real 409; translated message, stays on onboarding; current household unchanged | 8 × 201, then 409 "You already own 10 households"; UI 409 → "The household could not be created. Try again later." (not the API text), path `/onboarding`; back → the E6 household's 11 rooms | pass |
| E9 | Sign out, sign in as the new account (`/sign-in?redirect=/rooms`) | the previous user's household is not reused | profile reloaded; lands on onboarding without a back link | pass |
| E10 | Same sign-in | `/rooms` → `/onboarding` | `/onboarding` | pass |
| E11 | New account opens `/`, `/history`, `/settings`, `/rooms/kitchen` | each → `/onboarding` | each → `/onboarding` | pass |
| E12 | API stopped; reload `/rooms` | profile error with retry, path stays `/rooms` | "Your profile could not be loaded… Try again" on `/rooms`, no page content | pass |
| E13 | While the error shows, press the Settings link; switch to RO | gate stays (review's manual focus); translated text | path `/settings`, still the profile error; RO "Profilul tău nu a putut fi încărcat…", "Încearcă din nou" | pass |
| E14 | Start the API, press "Try again" (user without a household) | lands on onboarding, the old page never shows | `/onboarding`; the only heading seen (polled every 50 ms) was "Set up your home" | pass |
| E15 | RO, Studio, name of exactly 60 characters, Enter twice quickly | accepted; one POST with `locale: ro`; Rooms of the new household | one POST, `locale: "ro"`, 60-character name; `/rooms` "Camere" with 4 rooms | pass |
| E16 | `web/.env.example`, README | no demo-household variable; README states `seed:catalog` for onboarding | `.env.example`: removed; README still names `VITE_DEMO_HOUSEHOLD_ID` (lines 23, 69, 83, 112): left to task-doc-updates by the plan | not verified |
| E17 | Onboarding at 360 px, House chosen | no horizontal scroll; targets ≥ 44 px | width 345 ≤ 360; back link 44 px, cards 78 px, create 44 px | pass |
| E18 | Onboarding with an empty catalog (seed not finished) | — (not in scope) | `GET /api/catalog/templates` answers `[]`; the page shows only the intro, with no message and no way forward | see known issues |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| With an empty catalog (`seed:catalog` not run) the onboarding page shows the intro and nothing else: no empty state or hint, so a new user is stuck (E18) | low |

## Decision

pass: continue with task-gitops. R11's README part is checked by the user after task-doc-updates.
