---
task: completion-photo-ui
artifact: test-report
round: 1
tested_commit: e4b5152
verdict: pass            # pass | fail
---

# Test report: completion-photo-ui, round 1

## Environment

- Node.js 24.15.0, npm 11.12.1, Windows 11 Pro; Firebase emulators (Firestore 8080, Auth 9099, Storage 9199) for `demo-household-cleaning`, Temurin JDK 21.0.13
- Exploratory checks: emulators started in memory (no `--import`/`--export`), `seed:catalog` and `seed` demo data; the API on 3000 with `api/.env.example`; the Vite dev server on 5173 with the emulator web configuration; Playwright MCP (Chromium), signed in through the Auth emulator popup as `demo-apartment-1`; curl with `run token` tokens
- Test image: a 4000×3000 JPEG made with a canvas (blue marker at the top left), with an EXIF APP1 segment added by hand: `Make` = `TestCam`, `Orientation` = 6, GPS IFD (`GPSLatitudeRef`, `GPSLatitude`); and a text file named `not-an-image.jpg`

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), then test: API 235 passed, 0 failed, 0 skipped; web 321 passed, 0 failed, 0 skipped (44 files)
- Build (`npm --prefix web run build`): succeeds; lint: no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`api/test/photos-api.test.js`) | pass |
| T2 | yes (`http.spec.js`, "photo bytes") | pass |
| T3 | yes (`photos.spec.js`) | pass |
| T4 | yes (`photos.spec.js`) | pass |
| T5 | yes (`photos.spec.js`) | pass |
| T6 | yes (`TodayView.spec.js`, "a photo after recording") | pass |
| T7 | yes | pass |
| T8 | yes | pass |
| T9 | yes (`HistoryView.spec.js`, "a completion photo") | pass |
| T10 | yes | pass |
| T11 | yes | pass |
| existing suites (Undo test IDs, locale parity) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T6, E1, E5, E6, E8, E9, E10 | pass |
| R2 | T2, T4, T7, E2, E7 | pass |
| R3 | T3, T4, E3 | pass |
| R4 | T5, T8, E4, E6, E11 | pass |
| R5 | T9, E12 | pass |
| R6 | T10, E13 | pass |
| R7 | — | deferred to `history-photo-actions` (plan v2, user decision 2026-12-10; TD-completion-photo-ui-1); not in this increment |
| R8 | — | deferred, as R7 |
| R9 | — | deferred, as R7 |
| R10 | T11, E14 | pass |
| R11 | T1, E15 | pass |
| R12 | T6, T10, E1, E4, E6, E13 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Today (Romanian): Done on "Șterge blaturile" | snackbar with Add photo next to Undo, 44 px | "Șterge blaturile: gata \| Adaugă poză \| Anulează"; both buttons 44 px high | pass |
| E2 | Tap Adaugă poză, pick the 4000×3000 GPS photo | picker with `accept="image/*"`; one PUT `image/jpeg` with the token; success notice; snackbar closed | file chooser opened; one PUT `…/kitchen--kitchen-wipe-counters--2026-12-10/photo` → 200; alert "Poza a fost adăugată."; snackbar gone, no picker input left | pass |
| E3 | GET the stored photo as another member (`demo-apartment-2`) and parse the JPEG | `image/jpeg`, 1600 px longest side, no EXIF, upright | 200 `image/jpeg`, `Cache-Control: private`; 12 391 bytes, 1200×1600 (orientation 6 applied); segments APP0, APP2 (ICC), no APP1, no `Exif`, no `TestCam`, no GPS; History thumbnail shows the marker at the top right, as the 90° rotation requires | pass |
| E4 | Partly done on "Spală pe jos", Add photo, pick `not-an-image.jpg` | Add photo offered; read error; no PUT | snackbar "…: făcută parțial \| Adaugă poză \| Anulează"; alert "Fișierul nu a putut fi citit ca imagine."; no PUT sent | pass |
| E5 | Skip on "Șterge aragazul" | no Add photo | "Șterge aragazul: sărită \| Anulează" | pass |
| E6 | Did it yesterday on "Decalcifiază espressorul", PUT forced to 413 by a route, Add photo with the GPS photo | Add photo offered; upload error with reason; no photo | snackbar "…: notată pentru ieri \| Adaugă poză \| Anulează"; PUT 413; alert "Poza nu a putut fi salvată. Serverul a avut o problemă. Încearcă din nou mai târziu."; the completion has no `photo` in History | pass |
| E7 | Done on "Spală geamurile", Add photo, cancel the picker | nothing sent, no alert | no PUT, no alert; the hidden input stays until the next pick (Playwright's cancel fires no `cancel` event; plan risk) | pass |
| E8 | Postpone "Șterge dulapurile" to tomorrow | no Add photo | "Șterge dulapurile: amânată pe vin., 11 dec. \| Anulează" | pass |
| E9 | Room check-off "Baie" | no Add photo | "Baie: făcute: 2, sărite: 0 \| Anulează" | pass |
| E10 | Undo on the room snackbar (moved code) | the room's completions are removed | 2× DELETE → 204, snackbar closed | pass |
| E11 | After E6, the completion in the history list | no `photo` | row `kitchen--coffee-machine-descale--2026-12-09` without `photo` | pass |
| E12 | History at 360×740 with photos on the 1st and an older row (17th, PUT by curl) | thumbnail loads only in view; rows without photo send nothing; one line, no overflow | first load: 1 GET (top row); after scrolling to the 17th row: 2nd GET; 2 GETs for 2 photo rows, no other photo request; 56×56 thumbnails beside the text, page `scrollWidth` 345 ≤ 360 | pass |
| E13 | Tap the thumbnail; Close; then the same in English | full image in a dialog, Close; translated texts | dialog image 1200×1600 natural, 296×395 shown, same blob URL, alt "Poza pentru Decalcifiază fierbătorul", Close "Închide" 44 px; English: label "Show the photo: …", alt "Photo for …", "Close" | pass |
| E14 | Leave History for Today, then fetch the two thumbnail blob URLs | revoked | before: 200 each; after: fetch fails (`ERR_FILE_NOT_FOUND`) for both | pass |
| E15 | PUT a 1×1 PNG, set `photo.contentType` to `image/jpeg` in the Firestore emulator (REST), list, GET, DELETE | GET answers the object's type | list shows `image/jpeg`; GET 200 `Content-Type: image/png`, bytes equal to the PNG; DELETE 204 | pass |
| E16 | API log and browser console after the checks | no API errors, no tokens; console only expected errors | API log: no error lines, no token; console: the forced 413 (E6) and the two revoked blob fetches (E14) | pass |

Cleanup: browser closed; API, Vite and emulators stopped (the Firebase CLI, the Firestore emulator and Vite outlived their shells and were ended by PID, KI-completion-photo-1); all ports free; temporary images, scripts, logs and `.playwright-mcp/` deleted; `emulator-data/` untouched; data was in memory only.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None new. KI-completion-photo-1 (leftover emulator processes on Windows) occurred again; already recorded | minor |

## Decision

Pass: every plan test passes and every acceptance criterion in this increment is met; R7–R9 were moved to `history-photo-actions` by the user (plan v2). Continue with task-gitops.
