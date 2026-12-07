---
task: chores-crud-ui
artifact: test-report
round: 1
tested_commit: 3975a8a
verdict: pass            # pass | fail
---

# Test report: chores-crud-ui, round 1

## Environment

- Node 24.15.0, npm 11.12.1, Windows 11 Pro 10.0.26300; OpenJDK 21.0.13 (Temurin); Firebase Firestore and Auth emulators (project `demo-household-cleaning`, in memory, `seed:catalog` and `seed` run); Chromium through Playwright, signed in as a `demo-apartment` member

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build (built; the existing chunk-size warning only) and test command: API 143 passed, 0 failed, 0 skipped; web 123 passed (19 files), 0 failed, 0 skipped

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`choreForm.spec.js`: checkForm errors; plus one-off hides days) | pass |
| T2 | yes (`choreForm.spec.js`: newChoreBody, choreChanges; plus apiFieldErrors) | pass |
| T3 | yes (`chores.spec.js`: create/update order and count; plus equal dates keep place) | pass |
| T4 | yes (`RoomView.spec.js` › chores: empty dialog from Add chore) | pass |
| T5 | yes (adds a chore: one POST, row, count) | pass |
| T6 | yes (empty title: message, no POST) | pass |
| T7 | yes (edit prefilled, PATCH `{ minutes }`, no change sends nothing) | pass |
| T8 | yes (fixed rule read-only, PATCH `{ title }`) | pass |
| T9 | yes, split into T9a (POST 409) and T9b (PATCH 400 minutes) | pass |
| T10 | yes (`ChoreRow.spec.js`: one-off and fixed text) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T4, E1 | pass |
| R2 | T1, T6, E2 | pass |
| R3 | T3, T5, E3, E4 | pass |
| R4 | T7, E5, E13 | pass |
| R5 | T3, T7, E5, E6 | pass |
| R6 | T2, T8, E7 | pass |
| R7 | T9a, T9b, E8, E9, E10, E11 | pass |
| R8 | T10, E12 | pass |
| R9 | E14 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `/rooms/balcony` (2 chores), press "Add chore" | empty title, "Every N days" with 7, 15 min, "Shared pool" | as expected; Add chore also under the list | pass |
| E2 | In the add dialog: empty title, days `0`, minutes `241`, Save | three translated messages, no request | "The chore must have between 1 and 80 characters.", "…days from 1 to 365.", "…minutes from 1 to 240."; no POST in the network log | pass |
| E3 | Title `  Udă florile  `, 3 days, 10 min, a member, Save | one POST with five fields, dialog closes, row with badge | POST `{"title":"Udă florile","roomId":"balcony","recurrence":{"type":"elastic","everyDays":3},"minutes":10,"assignee":"demo-apartment-2"}` → 201; dialog closed; row first with "Today" | pass |
| E4 | Open Rooms from the navigation | Balcony card shows one chore more | "no appliances · 3 chores" (the Rooms page reloads the rooms on open, an existing behaviour; the store bump itself is T5) | pass |
| E5 | Edit "Udă florile": prefilled; change minutes 10 → 20, Save | prefilled values; PATCH `{ minutes }`; row shows 20 min | prefilled title, 3 days, 10 min, the member's name; PATCH `{"minutes":20}` → 200; row "20 min" | pass |
| E6 | Edit "Udă florile", Save without change | dialog closes, no request | no PATCH; no active overlay after save | pass |
| E7 | Edit the seeded fixed chore "Șterge balustrada", change the title | "Repeat: On fixed days" read-only, no toggle; PATCH has no `recurrence`; rule unchanged | as expected; PATCH `{"title":"Șterge balustrada bine"}`; `GET .../chores` still has `FREQ=MONTHLY;BYMONTHDAY=10` | pass |
| E8 | Add with the POST answered 409 (mocked route) | general message, dialog open, list unchanged | "The chore could not be saved. Try again later."; 3 rows before and after | pass |
| E9 | Edit with the PATCH answered 400 `fields.minutes` (mocked route, developer text) | translated minutes message, no developer text, row unchanged | "Give a whole number of minutes from 1 to 240."; row still 20 min | pass |
| E10 | Edit with the PATCH aborted (network failure) | general message, dialog open | general message shown | pass |
| E11 | Add a one-off chore with the POST delayed 1.5 s; press Save, then Enter in the title | one request only | one POST `{"title":"Curăță jardiniera","roomId":"balcony","recurrence":{"type":"once"},"minutes":15,"assignee":null}`; days field hidden for one-off | pass |
| E12 | Read the rows in EN and RO | Every N days / One-off / On fixed days, translated | EN: "Every 3 days", "One-off", "On fixed days"; RO: "La fiecare 3 zile", "O singură dată", "În zile fixe" | pass |
| E13 | 360 px, RO: focus an Edit button, press Enter; measure targets; empty title, Save | Edit reachable and opens the dialog; targets ≥ 44 px; no horizontal scroll; RO message | Edit focusable, Enter opens "Editează treaba"; Edit, Add chore, Save, Cancel 44 px, toggle 48 px (computed); no horizontal scroll on page or dialog; "Treaba trebuie să aibă între 1 și 80 de caractere." | pass |
| E14 | `RoomView.vue` line count at `3975a8a` | ≤ about 200 | 195 lines | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Pass: continue with task-gitops.
