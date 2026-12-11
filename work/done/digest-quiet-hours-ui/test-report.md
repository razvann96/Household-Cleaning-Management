---
task: digest-quiet-hours-ui
artifact: test-report
round: 1
tested_commit: 6d8c5c9
verdict: pass            # pass | fail
---

# Test report: digest-quiet-hours-ui, round 1

## Environment

- Node 24.15.0, Windows 11 Pro (Git Bash); OpenJDK 21.0.13.1; Firestore, Auth and Storage emulators in memory (project `demo-household-cleaning`, no import or export) with `run seed:catalog` and `run seed`; API and web dev servers (`start`) with `api/.env` and `web/.env.local` from the examples (deleted afterwards); Chromium through Playwright, 1280×800 (360×800 for E14), signed in as `demo-apartment-1` through the Auth emulator popup (a `google.com` provider was linked to the seeded user with the Admin SDK, as the seed creates none); today 2026-12-11
- Vite dev server: no service worker, so push is not available and the Notifications section shows its hint instead of the device switch

## Automated tests

- Clean install (`install`), `build` (built; only the existing "chunks larger than 500 kB" warning), `test`: API 251 passed, 0 failed, 0 skipped; web 409 passed, 0 failed, 0 skipped (55 files); `lint`: no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`digestSchedule.spec.js`: "toScheduleForm gives 08:00 …") | pass |
| T2 | yes ("checkSchedule flags a 7:30 digest time …") | pass |
| T3 | yes ("scheduleBody sends From/To while on and null while off …") | pass |
| T4 | yes ("digestHint follows the API's rule …") | pass |
| T5 | yes (`DigestScheduleForm.spec.js`: "starts from the saved digest time …") | pass |
| T6 | yes ("saves the digest time and quiet hours in one PATCH …") | pass |
| T7 | yes ("sends nothing for a bad digest time or From equal to To …") | pass |
| T8 | yes ("shows the API's quietHours error under From/To …") | pass |
| T9 | yes ("shows the hint as the values change …") | pass |
| T10 | yes (`DigestSettings.spec.js`: "shows the digest schedule with a loaded profile …") | pass |
| T11 | yes (`SettingsView.spec.js`: "keeps unsaved edits in the digest form …") | pass |
| T12 | yes (`SettingsView.spec.js`: "… saves Sunday off with the budget only in one PATCH", "sends nothing for 700 minutes and shows the API's timeBudget error …") | pass |
| T13 | yes (`memberPreferences.spec.js`: `toForm`, `checkForm`, `toBody` tests) | pass |
| T14 | yes (`locales.spec.js`, feature `pages`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T10; E1, E15, E16 | pass |
| R2 | T1, T5; E2, E5, E8 | pass |
| R3 | T1, T5; E3, E8 | pass |
| R4 | T3, T6; E5, E8 | pass |
| R5 | T2, T7; E6, E7 | pass |
| R6 | T3, T8; E9, E10, E12 | pass |
| R7 | T4, T9; E4, E5 | pass |
| R8 | T12, T13; E2, E11 | pass |
| R9 | T14; E13 and the Romanian texts in E4–E10 | pass |
| R10 | T11; E11 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Open Settings (RO), profile loaded, no push in this browser | "Rezumatul zilnic" form under the push hint | push hint, then "Rezumatul zilnic", "Ora rezumatului", "Ore de liniște", "Salvează" | pass |
| E2 | Look at the fresh profile's form and the preferences form | 08:00, switch off, no From/To; no time field in preferences | `08:00`, off, From/To hidden; 0 `type="time"` inputs in `preferences` | pass |
| E3 | Switch on, then off | From/To 22:00 / 07:00 shown, then hidden | shown with 22:00 / 07:00; both hidden after off | pass |
| E4 | Hint: 08:00 in 22:00–09:00; 23:00 in 22:00–07:00; 12:00; 07:00 (= To) | later 09:00; never; none; none | "…sosește la 09:00."; "…nu se trimite niciun rezumat. Alege o oră în afara lor."; none; none | pass |
| E5 | Save 23:00 with 22:00–07:00, then reload | one PATCH with both values, "Salvat.", hint kept (non-blocking); values back after reload | 1 PATCH `{"digestTime":"23:00","quietHours":{"from":"22:00","to":"07:00"}}` 200; "Salvat."; never-hint still shown; after reload 23:00, on, 22:00/07:00 | pass |
| E6 | From = To (07:00), Save | error under From/To, no request | "„De la” și „Până la” trebuie să difere."; 0 PATCH | pass |
| E7 | Empty digest time, Save | error on the time field, no request | "Introdu o oră în forma HH:MM."; 0 PATCH; the From/To error cleared | pass |
| E8 | Switch off, 08:00, Save, reload, switch on | `quietHours: null`; off after reload; defaults when turned on | `{"digestTime":"08:00","quietHours":null}`; after reload 08:00, off, From/To hidden; on shows 22:00 / 07:00 | pass |
| E9 | PATCH answered 400 `fields.quietHours`, then 400 `fields.digestTime` (mocked) | error under From/To, then on the time field; values kept | "Orele de liniște nu sunt valide. Verifică „De la” și „Până la”."; then "Introdu o oră în forma HH:MM."; 06:30 and 22:00 kept | pass |
| E10 | PATCH answered 500 (mocked) | general translated message, values kept | "Setările rezumatului nu au putut fi salvate. Serverul a avut o problemă. Încearcă din nou mai târziu."; 06:30 kept | pass |
| E11 | Unsaved minutes and digest edits; save preferences, then save the digest | each save keeps the other form's edits; preferences PATCH has only `timeBudget` | preferences PATCH `{"timeBudget":{…"mon":45…}}`, digest 09:15 and switch kept; digest PATCH `{"digestTime":"09:15","quietHours":{…}}`, Monday 50 kept | pass |
| E12 | Direct `PATCH /api/me`: From = To; `digestTime` "7:30"; no token | 400 with the named field; 401 | 400 `fields.quietHours`; 400 `fields.digestTime`; 401 | pass |
| E13 | Switch to EN: labels, both hints, From = To, empty time | English texts | "Daily digest", "Digest time", "When you get the summary of the day's chores.", "Quiet hours", "From", "To", "Save"; "Quiet hours hold the digest back: it arrives at 09:00."; "The digest time falls … Pick a time outside them."; "From and To must differ."; "Give a time as HH:MM." | pass |
| E14 | 360 px wide | no horizontal scroll; touch targets ≥ 44 px | From and To side by side (148 px each), page width 345 px; switch 56 px, Save 44 px high | pass |
| E15 | `GET /api/me` answered 500 (mocked), then Try again | no digest form while the profile failed; form after Try again | app-level "Your profile could not be loaded … Try again", no Notifications section or form; after Try again the form shows | pass |
| E16 | Temporary Vitest file (deleted after the run) mounting `DigestSettings` with state `loaded`: a subscribed device (switch on), and a device turned on with `enablePush` answering `enabled` | form shown with the switch on | switch checked and `digest-schedule` present in both cases; 1 passed | pass |

Notes:

- Browser console: only the 400, 401 and 500 responses caused on purpose in E9, E10, E12, E15.
- R1 with push available was not checked in a browser (the dev server registers no service worker): T10 covers the switch off, E16 the switch on.
- No manual checks for this part are kept in the repository; the e2e smoke journey does not open Settings, so `e2e` was not run.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

pass: continue with task-gitops.
