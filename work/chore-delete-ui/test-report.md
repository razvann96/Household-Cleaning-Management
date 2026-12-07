---
task: chore-delete-ui
artifact: test-report
round: 1
tested_commit: c9992b6
verdict: pass            # pass | fail
---

# Test report: chore-delete-ui, round 1

## Environment

- Node 24.15.0, npm 11.12.1, Windows 11 Pro 10.0.26300; OpenJDK 21.0.13 (Temurin); Firebase Firestore and Auth emulators (project `demo-household-cleaning`, in memory, `seed:catalog` and `seed` run); Chromium through Playwright, signed in as a `demo-apartment` member; `api/.env` and `web/.env.local` from the examples, removed afterwards

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build (built; the existing chunk-size warning only) and test command: API 143 passed, 0 failed, 0 skipped; web 129 passed (19 files), 0 failed, 0 skipped

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`chores.spec.js`: remove drops the chore and lowers its room's count, on 204 and on 404) | pass |
| T2 | yes (remove rejects and changes nothing when the DELETE fails) | pass |
| T3 | yes (`RoomView.spec.js` › chores: opens a menu labelled with the chore's title, with Edit and Delete) | pass |
| T4 | yes (› delete: one DELETE, the row and the room's count without a reload) | pass |
| T5 | yes (› delete: treats a 404 as deleted) | pass |
| T6 | yes (› delete: keeps the dialog open with the error when the DELETE answers 500) | pass |
| — | the four edit tests through the menu; `locales.spec.js` key parity | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T3, E1, E2 | pass |
| R2 | T4, E2 | pass |
| R3 | T1, T4, E3, E4, E8 | pass |
| R4 | T1, T5, E5 | pass |
| R5 | T2, T6, E6, E7, E8 | pass |
| R6 | T3, locale parity, E9 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `/rooms/hallway` (3 chores), 1280 px: measure the ⋮ buttons, open the first menu, choose Edit | one 44 × 44 button per row labelled with the title; Edit and Delete; Edit opens the prefilled dialog | "Actions for Spală pe jos" / "Aspiră" / "Șterge pantofarul", 44 × 44; items Edit, Delete (44 px high); "Edit chore" with title "Spală pe jos" | pass |
| E2 | Keyboard only: Tab to ⋮, Enter, ArrowDown to Delete, Enter; then Enter on the focused button | menu opens, arrows move, dialog names the chore with the history text and Cancel focused; Cancel sends nothing | ⋮ reached after 8 Tabs; Edit → Delete by arrows; "Delete Spală pe jos?", "The chore will be deleted. Its history of completions stays."; focus on Cancel; Enter closed it, 3 rows, no DELETE | pass |
| E3 | Delete "Spală pe jos" and confirm; then open Rooms from the navigation | one DELETE → 204, dialog closes, 2 rows; Hallway card shows 2 | `DELETE .../chores/hallway--hallway-mop-floor` → 204; no other request until navigation; dialog closed; 2 rows; card "no appliances · 2 chores" (the Rooms page reloads the rooms on open, an existing behaviour; the store bump itself is T4) | pass |
| E4 | Firestore emulator: query `completions` where `chore.id` is the deleted chore; read the chore document | history kept, chore gone | 16 completions still there; chore document 404 | pass |
| E5 | Open the delete dialog for "Aspiră", delete it in a second tab, then confirm in the first | 404, dialog closes, row goes, no error | DELETE → 404; dialog closed; 1 row left; no error text | pass |
| E6 | Confirm the delete of "Șterge pantofarul" with the DELETE answered 500, then aborted (network), then 403 (mocked routes) | dialog open with one translated error each time; row unchanged | "The chore could not be deleted. Try again later." once, dialog open, 1 row after each of the three | pass |
| E7 | Cancel after the errors, reopen the dialog | error cleared | dialog without the error text | pass |
| E8 | DELETE delayed 1.5 s; click Confirm twice and press Enter (last chore of the room) | one request; row goes; "no chores" shown | one DELETE sent; dialog closed; "No chores in this room." and Add chore shown | pass |
| E9 | `/rooms/balcony`, 360 px, RO: measure, open the menu and the dialog, confirm with a mocked 500 | Romanian label, items, dialog and error; 44 px targets; no horizontal scroll | "Acțiuni pentru Șterge balustrada", 44 × 44; "Editează", "Șterge"; "Ștergi Șterge balustrada?", "Treaba va fi ștearsă. Istoricul ei de realizări rămâne.", "Renunță" / "Șterge treaba" 44 px; "Treaba nu a putut fi ștearsă. Încearcă din nou mai târziu."; no horizontal scroll on page or dialog | pass |
| E10 | Browser console during E1–E9 | only the forced failures | only the 404, 500, 403 and aborted DELETE resource errors | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| After a confirmed chore delete the keyboard focus falls to `<body>`: the ⋮ button that opened the dialog leaves with its row, so the dialog cannot return the focus (noted in the dev log; moving the focus is out of scope) | low |

## Decision

Pass: continue with task-gitops.
