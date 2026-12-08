---
task: validation-messages
artifact: test-report
round: 1
tested_commit: 68e6971
verdict: pass            # pass | fail
---

# Test report: validation-messages, round 1

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13 (Temurin), Windows 11 Pro 10.0.26300
- Firebase emulators (Firestore 8080, Auth 9099) for `demo-household-cleaning`, started in memory (no import or export of `emulator-data/`); seeded with `run seed:catalog` and `run seed`
- API on 3000 and web dev server on 5173, with `api/.env` and `web/.env.local` copied from the examples for the session and deleted afterwards
- Browser: Playwright Chromium; signed in as `demo-apartment-1@example.com` through the Auth emulator. Most statuses come from `page.route` stubs that return the status with `{"error":"internal secret detail"}`, or abort the request for status 0. E24–E27 use the real API.

## Automated tests

- Clean install (`npm ci` in both parts), build (built; the existing chunk-size warning only), lint (exit 0, no problems in either part)
- API: 147 passed, 0 failed, 0 skipped; web: 211 passed, 0 failed, 0 skipped (26 files)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |
| T9 | yes | pass |
| T10 | yes | pass |
| T11 | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, E3, E7, E9, E10, E17, E27 | pass |
| R2 | T2, `locales.spec.js`, E19, E20, E21 (EN) and the other checks (RO) | pass |
| R3 | T3, T11, E1–E6, E16, E21, E22 | pass |
| R4 | T4, E7, E9, E11, E25 | pass |
| R5 | T5, E8, E10 | pass |
| R6 | T6, E13, E15, E17 | pass |
| R7 | T7, E18, E19, E20, E23, E24 | pass |
| R8 | T8, T9, E11, E12 | pass |
| R9 | T10, E14, E26 | pass |
| R10 | T11, E2, E7, E20, E24 (the stub's `error` text never appears) | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | RO, `/rooms`, rooms GET answers 403 | load sentence + forbidden | "Camerele nu au putut fi încărcate. Nu ai permisiunea să faci asta." | pass |
| E2 | `/rooms`, rooms GET 500 with the secret text | load sentence + server; secret absent | "… Serverul a avut o problemă. Încearcă din nou mai târziu."; secret not in the page | pass |
| E3 | `/`, plan GET aborted (status 0) | plan sentence + network | "Planul de azi nu a putut fi încărcat. Serverul nu a putut fi contactat. Verifică conexiunea și încearcă din nou." | pass |
| E4 | `/rooms/kitchen`, chores GET 404 | Room page load sentence + not found | "Camerele nu au putut fi încărcate. Nu mai există. Reîncarcă pagina." | pass |
| E5 | `/rooms/x` (real API) | the not-found page, unchanged | "Camera nu a fost găsită … Înapoi la Camere" | pass |
| E6 | `/rooms`, `GET /api/me` 500 | profile sentence + server; path stays | "Profilul tău nu a putut fi încărcat. Serverul a avut o problemă…"; URL `/rooms` | pass |
| E7 | Kitchen, Rename, PATCH 404 | save sentence + not found in the dialog | "Camera nu a putut fi salvată. Nu mai există. Reîncarcă pagina."; secret absent | pass |
| E8 | Kitchen, Add a chore "Test treaba", POST 500 | chore save sentence + server | "Treaba nu a putut fi salvată. Serverul a avut o problemă. Încearcă din nou mai târziu." | pass |
| E9 | Kitchen, Delete room and 17 chores, cascade DELETE 409 | delete sentence + conflict; the request is `?cascade=true` | "Camera nu a putut fi ștearsă. S-a schimbat între timp sau nu este permis acum. Reîncarcă pagina și încearcă din nou." | pass |
| E10 | Chore ⋮ → Șterge, DELETE 403 | chore delete sentence + forbidden | "Treaba nu a putut fi ștearsă. Nu ai permisiunea să faci asta." | pass |
| E11 | Add appliance, POST 400 with `fields.type` (not mapped) | appliance sentence + invalid | "Aparatul nu a putut fi salvat. Unele date nu sunt valide. Verifică-le și încearcă din nou." | pass |
| E12 | Same dialog, POST 400 with `fields.name` | only the name field message, no general sentence | "Numele trebuie să aibă între 1 și 60 de caractere." only | pass |
| E13 | Today, Gata, POST aborted (status 0) | complete sentence + network | "Treaba nu a putut fi marcată. Serverul nu a putut fi contactat. Verifică conexiunea și încearcă din nou." | pass |
| E14 | Today, Gata, POST 409 (stub) | "already recorded" info, no conflict sentence | "Pentru treaba asta s-a notat deja ceva azi." | pass |
| E15 | Today, Gata (real), then Anulează with DELETE 403 | undo sentence + forbidden | "Bifarea nu a putut fi anulată. Nu ai permisiunea să faci asta." | pass |
| E16 | Bifează o cameră, chores GET 404 | dialog load sentence + not found | "Treburile nu au putut fi încărcate. Nu mai există. Reîncarcă pagina." and "Încearcă din nou" | pass |
| E17 | Bifează o cameră → Bucătărie → Salvează, POST 401 | check-off sentence + session; dialog stays | "Camera nu a putut fi înregistrată. Sesiunea ta a expirat. Autentifică-te din nou."; the dialog and its rows stay | pass |
| E18 | Settings, Salvează, PATCH 401 | save sentence + session | "Preferințele tale nu au putut fi salvate. Sesiunea ta a expirat. Autentifică-te din nou." | pass |
| E19 | Language switcher EN, PATCH `/me` 403 (review F2) | UI in English; snackbar with the language sentence + forbidden | `<html lang="en">`; "The language could not be saved to your profile. You are not allowed to do this." | pass |
| E20 | EN, Settings Save, PATCH 500 | English save sentence + server; secret absent | "Your preferences could not be saved. The server had a problem. Try again later." | pass |
| E21 | EN, `/settings` reload, `GET /api/me` aborted | English profile sentence + network | "Your profile could not be loaded. The server could not be reached. Check your connection and try again." | pass |
| E22 | `/onboarding`, templates GET 500 | templates sentence + server | "Modelele de locuință nu au putut fi încărcate. Serverul a avut o problemă. Încearcă din nou mai târziu." | pass |
| E23 | `/onboarding`, Garsonieră → Creează locuința, POST 409 | create sentence + conflict; stays on onboarding | "Locuința nu a putut fi creată. S-a schimbat între timp sau nu este permis acum. Reîncarcă pagina și încearcă din nou."; URL `/onboarding` | pass |
| E24 | Sign out, sign in again, `PUT /api/me` 500 | profile sign-in sentence + server; stays on sign-in; secret absent | "Autentificarea nu a reușit: profilul tău nu a putut fi salvat. Serverul a avut o problemă. Încearcă din nou mai târziu."; URL `/sign-in`. Signing in again without the stub opens `/` | pass |
| E25 | Real API: delete `balcony` through the API as `demo-apartment-2`, then Rename it on the open page | real 404; save sentence + not found | PATCH 404; "Camera nu a putut fi salvată. Nu mai există. Reîncarcă pagina." | pass |
| E26 | Real API: record "Șterge aragazul" through the API, then press its Gata on the open page (R9) | real 409; "already recorded" info | POST 409; "Pentru treaba asta s-a notat deja ceva azi." | pass |
| E27 | Real API stopped: reload `/rooms`; then the browser goes offline and Încearcă din nou is pressed | the dev proxy answers 502, so the server reason; offline, the network reason | `/api/me` 502 → "… Serverul a avut o problemă…"; offline → "… Serverul nu a putut fi contactat. Verifică conexiunea și încearcă din nou." | pass |

E27: the dev log's note for testing says that stopping the API shows the network sentence. In development the Vite proxy answers a stopped API with 502, which the scope maps to `server` (R1); only a browser that cannot reach the app's origin gets status 0. The app behaves as the scope says; see "Known issues to record".

Temporary data: the emulators ran in memory and were stopped, so the completions and the deleted room are gone; the env files and the `.playwright-mcp/` folder were deleted. `git status` is clean.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| When the API is down behind a proxy (the Vite dev proxy answers 502), the user reads "The server had a problem. Try again later.", not "The server could not be reached": only a browser that cannot reach the app's origin gets the network reason (status 0). This follows R1 (5xx → server). | low |

## Decision

Pass: every test passes and every acceptance criterion is met. Continue with task-gitops.
