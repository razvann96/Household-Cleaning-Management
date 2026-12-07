---
task: appliances-crud-ui
artifact: test-report
round: 1
tested_commit: 37eb3d6
verdict: pass            # pass | fail
---

# Test report: appliances-crud-ui, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro; Firebase emulators (Firestore, Auth, project `demo-household-cleaning`, in memory, no import/export) with OpenJDK 21.0.13; `seed:catalog` and `seed` done; API and Vite dev server with `.env` files from the examples (removed afterwards); Chromium through Playwright, signed in to `demo-apartment`

## Automated tests

- Clean install (`ci` in api and web) and build: built (existing chunk-size warning only)
- Test command: API 143 passed, 0 failed, 0 skipped; web 104 passed, 0 failed, 0 skipped (18 files)
- Lint: no problems in api and web

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes (two tests) | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |
| T9 | yes | pass |
| existing web specs | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, T2, T6, E3, E6 | pass |
| R2 | T3, E1, E5 | pass |
| R3 | T4, T5, E2, E4, E10, E11 | pass |
| R4 | T1, T4, E3, E11 | pass |
| R5 | T2, T6, E5, E6, E11 | pass |
| R6 | T7, T8, E3, E5 | pass |
| R7 | T9, E7, E8, E9 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `/rooms/balcony` (no appliances), 1280 px, RO | "Niciun aparat în această cameră." and an enabled "Adaugă aparat", 44 px | as expected | pass |
| E2 | "Adaugă aparat" | title "Adaugă un aparat"; Save disabled until a type is picked; 15 translated types | as expected (Frigider … Saltea) | pass |
| E3 | Pick "Frigider": name; a name of spaces (Save), a 61-character name (Enter); then "  Frigider balcon  " | prefill "Frigider"; "Numele trebuie să aibă între 1 și 60 de caractere." and no request; then one POST | prefill "Frigider"; message both times; one POST `{"type":"fridge","name":"Frigider balcon","locale":"ro"}` 201; dialog closed, chip "Frigider balcon", the 2 fridge chores listed | pass |
| E4 | Add again, chores reload held back; read the select during the save (review F1) | 14 types, no "Frigider"; dialog closes after the reload | 14 types; "Ferestre" added, its 2 chores listed, dialog closed. During the reload the select shows the raw key `windows` (F1, accepted as debt in review round 1) | pass |
| E5 | Keyboard: focus the fridge chip, Enter, ArrowDown, Enter; a 61-character name + Enter; then "  Frigider mic  " + Enter | menu with only "Redenumește"; dialog "Redenumește aparatul" without a type select, name prefilled and focused; message, no request; PATCH | chip 44 px, menu item 44 px and focused by ArrowDown; prefill "Frigider balcon", focused; message, no request; PATCH `{"name":"Frigider mic"}` 200; chip "Frigider mic", dialog closed | pass |
| E6 | Chores after E5: the store's state in the page, and `GET .../chores?roomId=balcony` | both fridge chores have `appliance.name` "Frigider mic", without a reload; other chores unchanged | as expected in the store and in the API | pass |
| E7 | Add dialog open with "Saltea"; mattress added through the API; Save | 409; "Aparatul nu a putut fi salvat. Încearcă din nou mai târziu." in the dialog; chips unchanged | as expected; chips "Frigider mic", "Ferestre" | pass |
| E8 | Same dialog, POST aborted (network failure) | the same message; nothing changes | as expected | pass |
| E9 | Windows deleted through the API; Rename "Ferestre" to "Geamuri" | 404; the same message; chips unchanged | as expected | pass |
| E10 | All 15 types added to the hallway through the API; open `/rooms/hallway` | 15 chips, "Adaugă aparat" disabled | as expected | pass |
| E11 | 360 px, EN, `/rooms/office`: add "Kettle", then rename it "Office kettle" | 13 English types; prefill "Kettle"; POST `locale: "en"`; English kettle chore; dialogs fit, buttons 44 px; no horizontal scroll | POST `{"type":"kettle","name":"Kettle","locale":"en"}`; "Descale the kettle" listed; both dialog cards 17–329 px; Save 44 px; chip "Office kettle"; page `scrollWidth` 345 | pass |
| E12 | 360 px, hallway with 15 chips; a kettle renamed to 60 characters | the chips wrap, no horizontal scroll | chips wrap, `scrollWidth` 345; the 60-character chip is cut at the screen edge without an ellipsis (see Known issues) | pass |
| E13 | Browser console during E1–E12 | no app errors | only the expected 409, 404 and aborted request lines and Vite's "Outdated Optimize Dep" 504s right after the clean install (dev server) | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| A long appliance name (about 50+ characters) is cut at the chip's edge at 360 px, with no ellipsis or tooltip (Vuetify `v-chip` is `nowrap`, `overflow: hidden`); the read-only chips did the same before this task | minor |

## Decision

pass: continue with task-gitops.
