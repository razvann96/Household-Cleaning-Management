---
task: member-settings-ui
artifact: test-report
round: 1
tested_commit: 15e8412
verdict: fail
---

# Test report: member-settings-ui, round 1

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13 (Temurin), Windows 11 Pro 10.0.26300
- Firebase emulators (Firestore 8080, Auth 9099) for `demo-household-cleaning`, started in memory (no import or export of `emulator-data/`); catalog seeded with `run seed:catalog`
- API on 3000 and web dev server on 5173, with `api/.env` and `web/.env.local` copied from the examples for the session and deleted afterwards
- Browser: Playwright Chromium, 1280 px and 360 px wide

## Automated tests

- Clean install (`npm ci` in both parts), build (built; the existing chunk-size warning only), lint (no problems)
- API: 147 passed, 0 failed, 0 skipped; web: 188 passed, 0 failed, 0 skipped (25 files)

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
| T12 | yes | pass |
| T13 | yes | pass |
| T14 | yes | pass |
| T15 | yes | pass |
| T16 | yes | pass |
| Manual 1 (Sunday off, 07:30, reload) | yes | pass (E12, E13) |
| Manual 2 (EN, sign out, RO, same user signs in) | yes | pass (E15) |
| Manual 3 (360 px: rows fit) | yes | pass (E18) |
| Manual 3 (360 px: 44 px targets, VUE-6) | yes | fail (E19, X1) |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, T5, E1, E2, E3 | pass |
| R2 | T2, E4, E5 | pass |
| R3 | T3, E6, E7 | pass |
| R4 | T6, T8, E11 | pass |
| R5 | T6, T7, T8, E12, E13 | pass |
| R6 | T6, T8, E11, E12 | pass |
| R7 | T7, T9 (400 field error), E12, E16 (500 keeps values) | pass |
| R8 | T12, T16, E15 | pass |
| R9 | T13, E14, E16 | pass |
| R10 | T4, T14, E9, E10 | pass |
| R11 | T10 (Settings' own error state); E17 shows the shell's profile error (D84) first | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Budget set, then `PATCH /api/me {"locale":"en"}` | 200, `locale: "en"`, budget unchanged | as expected | pass |
| E2 | `PATCH /api/me {}` and `{"foo":1}` | 400 `fields.body` | 400 `fields.body` both | pass |
| E3 | `PATCH /api/me {"digestTime":"23:59","locale":"ro"}`, then GET | both stored, budget kept | as expected | pass |
| E4 | `PATCH {"locale":"fr"}`, then GET | 400 `fields.locale`, nothing written | as expected | pass |
| E5 | `PATCH {"locale":"fr","digestTime":"07:30"}` | 400, digest time not written | 400 `fields.locale`; GET showed no `digestTime` | pass |
| E6 | `PATCH {"digestTime":"07:30"}`, then GET | 200, returned by GET | as expected | pass |
| E7 | `digestTime` `"7:30"`, `"24:00"`, `"23:60"`, `"07:30:00"`, `730`, `null`, `" 07:30"` | 400 `fields.digestTime` | 400 each | pass |
| E8 | PATCH without token, with a garbage token, for a user without profile | 401, 401, 404 | as expected | pass |
| E9 | First `PUT /api/me {"locale":"en","name":"Hacker","email":"x@y.z"}`, then `PUT {"locale":"ro"}` | 201 `en`, name and email from the token; then 200 still `en` | as expected | pass |
| E10 | UI: saved choice EN, first Google sign-in (Auth emulator) | `PUT /api/me {"locale":"en"}`; UI stays English | as expected | pass |
| E11 | Settings for a profile without budget | 7 rows Monday first, available, 30 min; digest 08:00; status block below | as expected | pass |
| E12 | Monday 700, Save; then Monday 45, Sunday off, 07:30, Save | first: no request, "Give whole minutes from 0 to 600." by Monday; second: one PATCH with all seven keys, `sun: 0`, `digestTime: "07:30"`; "Saved." | as expected; Sunday field disabled at 0 | pass |
| E13 | Reload Settings | Sunday unavailable (0, disabled), Monday 45, 07:30 | as expected | pass |
| E14 | Signed in, choose RO in the switcher | `PATCH /api/me {"locale":"ro"}`, UI Romanian | as expected | pass |
| E15 | Unsaved Tuesday 99, choose EN; sign out, choose RO on sign-in page, same user signs in | Tuesday stays 99; after sign-in UI English, existing profile keeps `en` | Tuesday 99; `PUT {"locale":"ro"}` then `GET /me`; UI, `<html lang>` and saved choice `en` | pass |
| E16 | PATCH answered 500 (Playwright route): choose RO; edit Monday 55 and Save | UI stays RO with the translated snackbar; Monday 55 kept, general error | as expected | pass |
| E17 | `GET /api/me` answered 503, reload Settings; then Retry with the API back | error with Retry, no form; form after Retry | shell's profile error with Retry, no form; form after Retry | pass |
| E18 | 360 px wide, in EN and RO | no horizontal scroll, rows fit | no overflow; rows end at 329 px | pass |
| E19 | 360 px: measure the targets | ≥ 44 px high (VUE-6) | switches (`.v-switch`) 40 px; minutes fields (`.v-field`) 40 px; digest time 56 px; Save 44 px | fail |

Not run separately: the README "Manual checks" for the profile are covered by E1–E9 (same requests with curl).

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| X1 | The Available switches and the minutes fields are 40 px high, below VUE-6's 44 px touch targets (manual check 3); both use `density="compact"` (`web/src/views/SettingsView.vue:146`, `:164`) | 360 px wide, open Settings, measure `.v-switch` and `.v-text-field .v-field` in the budget rows: 40 px each | minor |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Fail: every requirement is met, but X1 breaks VUE-6 (manual check 3). Back to task-development; if the user accepts X1 as debt instead, this report can be re-issued as pass.
