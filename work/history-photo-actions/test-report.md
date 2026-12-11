---
task: history-photo-actions
artifact: test-report
round: 1
tested_commit: 21a7c44
verdict: pass            # pass | fail
---

# Test report: history-photo-actions, round 1

## Environment

- Node.js 24.15.0, npm 11.12.1, Windows 11 Pro; Firebase emulators (Firestore 8080, Auth 9099, Storage 9199) for `demo-household-cleaning`, OpenJDK 21.0.13
- Exploratory checks: emulators in memory (no `--import`/`--export`), `seed:catalog` and `seed` demo data; the API on 3000 with a temporary `api/.env` from `api/.env.example`; the Vite dev server on 5173 with a temporary `web/.env.local` from `web/.env.example`; Playwright MCP (Chromium) at 360×740, signed in as `demo-apartment-1`; curl with `run token` tokens for `demo-apartment-1` and `demo-apartment-2`; failures forced with Playwright `page.route`
- Test files: two 640×480 PNGs (red, green) made with Node, a damaged JPEG and a text file named `not-an-image.jpg`

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), then test: API 235 passed, 0 failed, 0 skipped; web 328 passed, 0 failed, 0 skipped (44 files)
- Build (`npm --prefix web run build`): succeeds; lint: no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`HistoryView.spec.js`, "photo actions") | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 (added in development: 404 on Remove) | yes | pass |
| existing suites (`locales.spec.js`, `HistoryView.spec.js`, `photos.spec.js`, `history.spec.js`, `TodayView.spec.js`) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1 | pass |
| R2 | T2, E2, E3, E5 | pass |
| R3 | T3, E2, E8 | pass |
| R4 | T4, E3, E11 | pass |
| R5 | T5, E4, E5 | pass |
| R6 | T6, T7, E6, E7, E8, E9 | pass |
| R7 | T3, T5, E2, E5 | pass |
| R8 | T2, T5, E1, E4, E10, E11 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `/history` at 360 px (Romanian), after a skipped, a postponed and a skipped-with-photo completion recorded by curl | ⋮ on done, partly done and the skipped row with a photo; none on skipped or postponed rows without one; 44 px; no sideways scroll | 20 done/partly rows with ⋮; "Șterge chiuveta" (skipped, photo) has ⋮; "Șterge aragazul" (skipped) and "Dezinfectează tastatura" (postponed) have none; ⋮ 44×44, label "Acțiuni pentru poză: <title>"; `scrollWidth` 345 | pass |
| E2 | ⋮ on "Șterge balustrada" (done, no photo) → "Adaugă poză", pick `red.png` | only Add photo, 44 px; file chooser from the menu item; one PUT; "Poza a fost adăugată."; thumbnail | menu: "Adaugă poză" (h 44); chooser opened; PUT `…/balcony--balcony-wipe-railing--2026-12-10/photo` → 200, then one GET; snackbar "Poza a fost adăugată."; thumbnail shown | pass |
| E3 | ⋮ → "Înlocuiește poza", pick `green.png` | Replace and Remove only; new photo loads; old blob URL revoked | menu "Înlocuiește poza", "Șterge poza" (h 44); PUT 200, GET 200; new blob URL, the old one fails to fetch (revoked); thumbnail pixel green (40,160,60); "Poza a fost adăugată." | pass |
| E4 | ⋮ → "Șterge poza", then "Anulează" | dialog in Romanian, Cancel focused, 44 px; nothing sent | "Ștergi poza pentru Șterge balustrada? Anulează Șterge poza"; focus on Cancel; both buttons h 44; dialog 312 px wide; no DELETE; thumbnail stays | pass |
| E5 | Remove → confirm | one DELETE; thumbnail gone; "Poza a fost ștearsă."; menu back to Add photo | DELETE → 204; no thumbnail; snackbar "Poza a fost ștearsă."; menu "Adaugă poză" | pass |
| E6 | DELETE forced to 500, Remove → confirm | translated error with reason; thumbnail stays | red snackbar "Poza nu a putut fi ștearsă. Serverul a avut o problemă. Încearcă din nou mai târziu."; thumbnail kept; dialog closed | pass |
| E7 | PUT forced to 500, Add photo with `red.png` | error with reason; row unchanged | "Poza nu a putut fi salvată. Serverul a avut o problemă. Încearcă din nou mai târziu."; no thumbnail; ⋮ enabled again | pass |
| E8 | Add photo with a damaged JPEG; then a cancelled picker | read error, no PUT; cancel sends nothing | "Fișierul nu a putut fi citit ca imagine.", no PUT; cancelled chooser: no request, no message | pass |
| E9 | Photo of the skipped "Șterge chiuveta" deleted by `demo-apartment-2` (curl, 204), then Remove → confirm in the open page | 404 treated as removed (dev-log deviation) | DELETE → 404; thumbnail gone; "Poza a fost ștearsă."; the ⋮ disappears (skipped, no photo) | pass |
| E10 | EN: menu, dialog, Add, Replace, failed and successful Remove | English texts | label "Photo actions: Șterge balustrada"; "Replace photo", "Remove photo"; "Remove the photo of Șterge balustrada? Cancel Remove photo"; "Photo added."; "The photo could not be removed. The server had a problem. Try again later."; "Photo removed."; `scrollWidth` 345 | pass |
| E11 | Tap the thumbnail; reload; GET the photo as `demo-apartment-2`; list completions | viewer with Close only; photo kept; JPEG; `uploadedAt` of the last PUT | dialog buttons: "Close" only; after reload the thumbnail is there; GET 200 `image/jpeg` (FF D8 FF); `photo.uploadedAt` 09:01:33.404Z, the last Replace | pass |
| E12 | API log and browser console after the checks | no API errors or tokens; only expected console errors | API log: no error line, no token (PUT 200 ×6, DELETE 204 ×3, 404 ×1); console: one revoked blob fetch (E3), three forced 500s (E6, E7, E10), the 404 (E9) | pass |

Cleanup: language set back to RO; browser closed; API, Vite and emulators stopped by PID, all ports free; temporary `.env` files, test images, scripts, emulator debug logs and `.playwright-mcp/` deleted; data was in memory only.

Not checked: the picker on a real phone (plan risk "Picker activation"); in Chromium the chooser opens from the menu item's click.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Pass: every plan test passes and every acceptance criterion is met. Continue with task-gitops.
