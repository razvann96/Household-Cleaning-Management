---
task: today-more-states
artifact: test-report
round: 1
tested_commit: dc1ad21
verdict: pass            # pass | fail
---

# Test report: today-more-states, round 1

## Environment

- Node v24.15.0, OpenJDK 21.0.13.1 (Temurin), Windows 11 Pro 10.0.26300
- Firestore and Auth emulators (project `demo-household-cleaning`, started without `--import`/`--export-on-exit`, so the data was temporary; `run seed:catalog` and `run seed`), API on 3000, Vite dev server on 5173, Chromium through Playwright, signed in through an existing browser session (the token's `user_id` is `demo-apartment-1`, checked in the second run); plan day 2026-12-07; two runs (E1–E14, then E15–E16 with a fresh setup); `api/.env` and `web/.env.local` from the examples, deleted afterwards

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build (built; the existing chunk-size warning only), lint (no problems) and test command: API 143 passed, 0 failed, 0 skipped; web 161 passed, 0 failed, 0 skipped (22 files)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (3 tests in `planActions.spec.js`) | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |
| T9 | yes | pass |
| T10 | yes (existing `TodayView.spec.js` and `plan.spec.js` tests) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T2, E1 | pass |
| R2 | T4, E3 | pass |
| R3 | T3, E2 | pass |
| R4 | T5, T6, E4, E5, E6 | pass |
| R5 | T7, E8, E15 | pass |
| R6 | T5, E2, E4, E15 | pass |
| R7 | T7, T10, E7, E8, E12 | pass |
| R8 | T8, E9, E10 | pass |
| R9 | T9, E11, E12 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Open ⋮ on plan row "Șterge blaturile" and on later row "Spală geamurile" (RO, desktop width) | four items; labelled 44 px button | both: "Făcută parțial", "Sari peste", "Amână…", "Am făcut-o ieri"; button "Acțiuni pentru <title>" 44 × 44, items 44 px high | pass |
| E2 | Skip on "Șterge blaturile", then Undo | one POST `skipped`, row leaves, GET; Undo DELETEs the returned ID | POST `{"status":"skipped"}` 201, GET, row gone, snackbar "Șterge blaturile: sărită / Anulează"; DELETE `…/completions/kitchen--kitchen-wipe-counters--2026-12-07` 204, GET, row back | pass |
| E3 | Partly done on "Dezinfectează toaleta" (10 min) | POST `partial` without minutes; API records half | POST `{"status":"partial"}` 201, GET, summary "Mai ai 25 din 30 min · 5 min făcute", snackbar "…: făcută parțial" | pass |
| E4 | Postpone… on "Șterge aragazul" → "Peste 3 zile", then Undo | dialog with presets and date field (min tomorrow, max +30); POST `until` 2026-12-10; Undo works | dialog "Amână: Șterge aragazul", Mâine / Peste 3 zile / Săptămâna viitoare / Altă zi / Renunță / Amână, all 44 px; field `min` 2026-12-08, `max` 2027-01-06; POST `{"status":"postponed","until":"2026-12-10"}` 201, dialog closed, snackbar "…: amânată pe joi, 10 dec."; Undo DELETE 204, GET, row back | pass |
| E5 | In the dialog pick 2027-01-07 (+31), then 2026-12-07 (today), then empty, each with "Amână" | nothing sent, range error | no request in all three; "Alege o zi între mâine și peste 30 de zile." under the field | pass |
| E6 | Pick 2027-01-06 (+30) and confirm; EN "Tomorrow" and "Next week"; Cancel | POST with that day; Cancel sends nothing | POST `until` 2027-01-06, "…amânată pe mie., 6 ian."; EN `until` 2026-12-08 "postponed to Tue, Dec 8" and "…to Mon, Dec 14"; Cancel closes, no request | pass |
| E7 | Another member records "Șterge blaturile" today through the API, then Skip in the page | 409, "today" text, plan fetched again | "Pentru treaba asta s-a notat deja ceva azi." (`role="alert"`), row gone after the refresh | pass |
| E8 | Another member records "Spală pe jos" for 2026-12-06, then "Am făcut-o ieri"; then "Am făcut-o ieri" on "Aspiră" | 409 with the "yesterday" text and GET; then POST `on` 2026-12-06 | POST `{"status":"done","on":"2026-12-06"}` 409, GET, "Pentru treaba asta s-a notat deja ceva ieri."; "Aspiră": 201, GET, snackbar "Aspiră: notată pentru ieri"; the row stays, as the API schedules it: the chore repeats on fixed days (weekly, Monday), and the next Monday after yesterday is today | pass |
| E9 | Skip with the POST delayed 3 s, tap Done on the same row | Done and ⋮ disabled; no second POST | Done and ⋮ disabled, other rows enabled; one POST only | pass |
| E10 | POST answered 500 (Playwright route) on "Did it yesterday" | row stays, error | row stays and ⋮ enabled, "Treaba nu a putut fi marcată. Încearcă din nou." | pass |
| E11 | Switch to EN; menu, dialog, notices for all four actions | English texts | "Partly done", "Skip", "Postpone…", "Did it yesterday"; "Postpone <title>", "Tomorrow", "In 3 days", "Next week", "Another day", "Cancel", "Postpone", "Pick a day from tomorrow to 30 days ahead."; "<title> skipped", "<title>: partly done", "<title> postponed to Mon, Dec 14", "<title> recorded for yesterday", "Undo" | pass |
| E12 | EN 409s, set up as in E7 and E8 | English "today" / "yesterday" texts | "Something was already recorded for this chore yesterday." and "…today." | pass |
| E13 | 360 px, EN, later section open; postpone dialog | no horizontal scroll, buttons 44 px | no horizontal scroll; dialog 312 px wide, buttons 44 px; Undo 44 px; ⋮ placement: see "Known issues to record" (measured with the desktop scrollbar hidden, so the content is 360 px wide as on a phone). Once, right after the language switch, a scripted ⋮ click left the menu closed; the next click and 3 further tries opened it (automation timing, not recorded as an issue) | pass |
| E14 | Range error shown, then a valid day typed (review F1) | known nit | the error stays until "Postpone" is pressed again, as F1 says; a valid confirm then sends | pass (nit, accepted in review) |
| E15 | "Did it yesterday" on "Șterge aragazul", then Undo | Undo DELETEs yesterday's completion ID | POST `{"status":"done","on":"2026-12-06"}` 201, GET, row gone, "Șterge aragazul recorded for yesterday"; Undo: DELETE `…/completions/kitchen--stove-wipe--2026-12-06` 204, GET, row back | pass |
| E16 | README manual check 17 (regression): Done on "Șterge blaturile", then Undo | as before this task | POST `{"status":"done"}` 201, GET, "25 of 30 min left", snackbar "Șterge blaturile done / Undo"; DELETE `…--2026-12-07` 204, GET, 30 of 30 and the row back | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| KI-today-ui-1 got worse: at 360 px the extra ⋮ wraps more often. With the seeded `demo-apartment` titles (EN badges), Done stays on the title line but ⋮ wraps alone onto the next line, left-aligned and away from Done, on 4 of 8 rows (e.g. "Dezinfectează toaleta", "Spală pe jos"); on 1 row both buttons go under the title; 3 rows keep everything on one line. Nothing overflows and all buttons stay 44 px | low |
| "Did it yesterday" on a chore that repeats on fixed days can leave it due today (the next occurrence after yesterday is today, e.g. weekly on Monday, used on a Monday); API behaviour, the refetch shows it | low |

## Decision

pass: every test passes and every acceptance criterion is met. Continue with task-gitops; task-doc-updates should update KI-today-ui-1 with the 360 px finding.
