---
task: today-ui
artifact: test-report
round: 1
tested_commit: 137a520
verdict: pass            # pass | fail
---

# Test report: today-ui, round 1

## Environment

- Node v24.15.0, OpenJDK 21.0.13.1 (Temurin), Windows 11 Pro 10.0.26300
- Firestore and Auth emulators (project `demo-household-cleaning`, `run seed:catalog` and `run seed`), API on 3000, Vite dev server on 5173, Chromium through Playwright; `api/.env` and `web/.env.local` from the examples, deleted afterwards

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build (built; the existing chunk-size warning only) and test command: API 143 passed, 0 failed, 0 skipped; web 150 passed, 0 failed, 0 skipped (21 files)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (2 tests) | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |
| T9 | yes (plus the empty-plan Undo error test from the fix increment) | pass |
| T10 | yes | pass |
| T11 | yes | pass |
| T12 | yes (`today` feature row) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T5, E1 | pass |
| R2 | T1, T5, E1 | pass |
| R3 | T5, E1, E12 | pass |
| R4 | T6, E2 | pass |
| R5 | T3, T7, E3 | pass |
| R6 | T7, E3, E13, E14, E15 | pass |
| R7 | T4, T8, E5, E6, E16 | pass |
| R8 | T9, E7, E8 | pass |
| R9 | T2, T4, E4 | pass |
| R10 | T1, T10, E9, E10 | pass |
| R11 | T11, T12, E1, E11 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Signed in as `demo-apartment-1`, open `/` (RO, 1280 px) | Today page with the API's plan (curl: budget 30, used 0, 4 chores, 4 later) | "Mai ai 30 din 30 min · 0 min făcute"; 4 rows with title, "Întârziată"/"Azi", room · min, button "Gata: <title>"; no "coming soon" | pass |
| E2 | Count later rows, then click "Dacă mai ai timp (4)" | rows only after opening | 0 rows before, 4 after, `aria-expanded="true"` | pass |
| E3 | Done on "Șterge blaturile", then Undo | one POST, row leaves, GET; snackbar; DELETE with the returned ID, GET, row back | POST `{"status":"done"}` 201, row gone, GET, summary 25 of 30; snackbar "Șterge blaturile: gata / Anulează"; DELETE `.../completions/kitchen--kitchen-wipe-counters--2026-12-07` 204, GET, row and 30 of 30 back | pass |
| E4 | Double-click Done | one POST | 1 POST (201), no message | pass |
| E5 | Complete "Șterge aragazul" as `demo-apartment-2` through the API, then Done in the page | 409, plan fetched again, "already done" | 409, GET, info alert (`role="alert"`) "Treaba a fost deja făcută azi.", row gone after the refresh | pass |
| E6 | POST answered 500 (Playwright route) | row stays, error | row stays and enabled, "Treaba nu a putut fi marcată. Încearcă din nou." | pass |
| E7 | Done on "Aspiră", delete that completion through the API, then Undo | 404 counts as undone | DELETE 404, no message, GET, row back | pass |
| E8 | DELETE answered 500 | error, no Undo left | "Bifarea nu a putut fi anulată. Încearcă din nou.", snackbar closed; the previous message cleared on the Done before it | pass |
| E9 | Plan GET answered 500, reload, then Retry with the API back | error and Retry; Retry loads | "Planul de azi nu a putut fi încărcat." and "Încearcă din nou" (44 px); Retry shows the summary | pass |
| E10 | Mocked plan with empty `chores` and `later`; then empty `chores` with 1 later chore | empty text; "none fits" with the later section | "Nothing due today."; summary, "No chore fits the time left today.", "If you have more time (1)" | pass |
| E11 | Switch to EN | every new label in English | summary "10 of 30 min left · 20 min done", "Done", `aria-label` "Done: <title>", "Overdue"/"Today", later header, snackbar "<title> done / Undo", "Today's plan could not be loaded." / "Try again" | pass |
| E12 | 360 px (EN, later open) and 1280 px | no horizontal scroll; Done, Undo, Retry at least 44 px | no horizontal scroll, no row overflow; all buttons 44 px high; snackbar above the bottom bar | pass |
| E13 | Done, pointer away | snackbar closes after about 8 s | closed after about 8.3 s | pass |
| E14 | Done, hover the snackbar 11 s, then move away | timer paused while hovered | still open after 11 s; closed about 8.4 s after leaving | pass |
| E15 | Done, wait 5 s, Done on another chore | timer restarts, text of the second chore | text of the second chore; closed about 8.5 s after the second Done | pass |
| E16 | Done after an error message | message clears | message gone | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| At 360 px a long title (e.g. "Decalcifiază espressorul" with "Overdue") pushes the Done button onto its own line, left-aligned under the title, while the other rows keep it on the right; nothing overflows and the button stays 44 px | low |

## Decision

pass: every test passes and every acceptance criterion is met. Continue with task-gitops.
