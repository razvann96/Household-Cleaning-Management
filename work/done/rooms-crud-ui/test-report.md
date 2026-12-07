---
task: rooms-crud-ui
artifact: test-report
round: 1
tested_commit: 84acda0
verdict: pass            # pass | fail
---

# Test report: rooms-crud-ui, round 1

## Environment

- Node.js 24.15.0, npm 11.12.1, Windows 11 Pro; Firebase emulators (Firestore, Auth, project `demo-household-cleaning`, in memory, no import/export) with OpenJDK 21.0.13; `seed:catalog` and `seed` done; API and Vite dev server from the `.env` examples; Chromium through Playwright, signed in as `demo-apartment-1`

## Automated tests

- Clean install (`ci` in api and web) and build: built (existing chunk-size warning only)
- Test command: API 143 passed, 0 failed, 0 skipped; web 94 passed, 0 failed, 0 skipped (18 files)
- Lint: no problems in api and web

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
| existing web specs | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1–T4, E5, E14 | pass |
| R2 | T5, E1, E2, E13 | pass |
| R3 | T6, E3, E13 | pass |
| R4 | T9, E5, E14 | pass |
| R5 | T7, T10, E2, E5 | pass |
| R6 | T11, E6, E7, E14 | pass |
| R7 | T12, E8 | pass |
| R8 | T11, E6, E7, E8 | pass |
| R9 | T8, E10, E11, E12 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `/rooms` at 1280 px (RO): "Adaugă o cameră" → dialog, then Tab | no field focused at open; Tab reaches the type first; Save disabled until a type is picked | focus on the dialog content, Tab → "Tipul camerei" input; Save disabled | pass |
| E2 | Type list; blank name and a 61-character name (Save button, then Enter) | 9 translated types; "Numele trebuie să aibă între 1 și 60 de caractere." by the field; no request | 9 types (Bucătărie … Cămară); message shown both times, the 61 characters kept in the field (no cut); no POST | pass |
| E3 | Empty name, pick "Birou", then "Baie"; type "  Baie mică  ", Save; then a second create ("Hol") and a third after validation errors ("  Balcon mic  ") | name prefilled "Birou", a typed name kept on type change; 201, `/rooms/<new id>` with its default chores | prefill "Birou" then "Baie"; POST `{"type":"hallway","name":"Hol","locale":"ro"}` 201; route `/rooms/<id>`, page lists the 2 default balcony chores | pass (see note 1) |
| E4 | Room page buttons at 360 px | Rename and Delete at least 44 px | both 44 px | pass |
| E5 | Rename "Balcon mic": empty name, then "  Terasă  " + Enter | focus on the name; message and no request; PATCH `{"name":"Terasă"}` 200, title changes at once | as expected; dialog closed, `h1` "Terasă" | pass |
| E6 | Delete "Terasă" (2 chores): open, Enter on the focused button; open again, confirm | Cancel focused, closes; "Ștergi Terasă?", "Cele 2 treburi…", "Șterge camera și 2 treburi"; `DELETE …?cascade=true` 204, `/rooms` without it, no not-found title, no scrim or scroll lock | all as expected; `h1` sequence "Terasă" → "Camere"; 0 overlays, no `overflow` lock | pass |
| E7 | Room with 0 chores ("Gol unu", chores removed through the API): Delete | "Camera nu are treburi.", "Șterge camera"; plain `DELETE` 204; room gone | as expected | pass |
| E8 | "Gol doi" shown with 0 chores, dialog open; a chore added through the API; confirm, then confirm again | 409 on the plain DELETE; dialog stays open with "Șterge camera și 1 treabă", room still shown; second confirm sends `?cascade=true` | `409`, dialog open, "Treaba ei va fi ștearsă și ea.", `h1` "Gol doi"; then `204 …?cascade=true`, room gone from `/rooms` | pass |
| E9 | Browser console during E1–E8 | no app errors | only the browser's own "Failed to load resource" lines for the expected 409/404 answers | pass |
| E10 | Household filled to 30 rooms through the API; Add room "Cămară", Save | 409, one translated message in the dialog, list unchanged | 409; "Camera nu a putut fi salvată. Încearcă din nou mai târziu."; 30 cards before and after | pass |
| E11 | Same dialog, POST aborted (network failure) | the same message, nothing changes | as expected | pass |
| E12 | Room page open, room deleted through the API; then Rename "Nou" and Delete | 404: one translated message in each dialog; title and stores unchanged | PATCH 404 → save message; DELETE 404 → "Camera nu a putut fi ștearsă…"; title "Plin 1", route unchanged | pass |
| E13 | 360 px, EN: Add room → "Bathroom", Save | name "Bathroom"; POST `locale: "en"`; room page with English default chores; dialog fits | POST `{"type":"bathroom","name":"Bathroom","locale":"en"}`; 6 chores in English; card 17–329 px, no horizontal scroll, buttons 44 px | pass |
| E14 | 360 px, EN: Rename to "Guest bathroom"; Delete dialog, then Cancel; chores read through the API | title changes; Cancel focused; "Delete room and 6 chores" fits; every chore's `room.name` "Guest bathroom" | as expected; both dialogs within 17–329 px, no horizontal scroll, buttons 44 px; API returns 6 chores with `room.name` "Guest bathroom" | pass |

Note 1: the first create of the session stayed on `/rooms` (room created). The Vite log shows "dependency optimized: vuetify/components/VChip … reloading" at that moment: the clean install had cleared Vite's dependency cache, and the first lazy load of the Room page made the dev server reload the whole page. Every later create opened the new room (E3, E13). A development-server effect, not the app's.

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
