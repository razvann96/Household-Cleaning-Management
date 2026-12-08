---
task: chores-multi-sort
artifact: test-report
round: 1
tested_commit: 8e3051f
verdict: pass            # pass | fail
---

# Test report: chores-multi-sort, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro, Temurin JDK 21.0.13; Firestore and Auth emulators (`demo-household-cleaning`) after `run seed:catalog` and `run seed`; `api/.env` and `web/.env.local` from the examples (removed afterwards); Chromium through Playwright, signed in as a `demo-apartment` member (56 chores, 7 rooms)

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build (built; only the existing chunk-size warning), lint: no problems
- API: 155 passed, 0 failed, 0 skipped; web: 234 passed, 0 failed, 0 skipped (30 files)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`choreSort.spec.js`, R3) | pass |
| T2 | yes (R4) | pass |
| T3 | yes (R5) | pass |
| T4 | yes, as two tests (R7 round trip, R8 fallback) | pass |
| T5 | yes (`ChoresView.spec.js`, R1) | pass |
| T6 | yes (R7) | pass |
| T7 | yes (R6, R7) | pass |
| T8 | yes, as two tests (error with Retry, empty) | pass |
| T9 | yes (`App.spec.js`: five links, labels, `/chores` active link and title) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T5, E1 | pass |
| R2 | T9, E2, E10 | pass |
| R3 | T1, E6 | pass |
| R4 | T2 | pass |
| R5 | T3, E3 | pass |
| R6 | T7, E4, E5 | pass |
| R7 | T6, T7, E3, E4, E7 | pass |
| R8 | T4, E8 | pass |
| R9 | T8, E11 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Open `/chores` | every household chore once, with title, due badge, minutes, importance and room link, no ⋮ menu | 56 rows in 7 rooms, each with "Importanță: …" and a room link; no menu | pass |
| E2 | On `/rooms` at 1280 px, click "Treburi" | `/chores` opens, only "Treburi" has `aria-current="page"` | as expected | pass |
| E3 | Open `/chores?sort=room,-minutes` | builder "1. Cameră ↑", "2. Durată ↓"; rows by room (ro collation), then minutes descending | as expected; rooms Baie, Balcon, Birou, Bucătărie, Dormitor, Hol, Sufragerie | pass |
| E4 | On `/chores` add Importance, flip it | URL `sort=due,-importance`, `history.length` unchanged | as expected (delta 0) | pass |
| E5 | Builder limits | Add menu lists only free keys; remove disabled for the last criterion; Add disabled with all four keys | menu: Importanță, Cameră, Durată; remove of the only criterion disabled; Add disabled at `due,room,minutes,importance` | pass |
| E6 | Open `?sort=-importance,minutes` | importance Mare → Normală → Mică, ties by minutes, then title | order holds over all 56 rows, in RO and EN | pass |
| E7 | Reload after a sort change; five sort changes, then Back and Forward | reload keeps the sort; Back leaves the page (no sort entries); Forward restores the last sort | reload kept "Data scadentă ↑, Importanță ↓"; Back → `/rooms`; Forward → same query and builder | pass |
| E8 | `?sort=foo,-due,due`, `?sort=`, `?sort=foo`, `?sort=room,room,-room` | Data scadentă ↓; ↑; ↑; Cameră ↑ | as expected | pass |
| E9 | Switch to EN | "All chores", builder "1. Importance ↓", aria-labels "Importance, descending. Change the direction." and "Remove Duration" | as expected | pass |
| E10 | 360 px and 1280 px | 360: five bottom-nav items on one row, no horizontal scroll, builder wraps, controls 44 px high; 1280: sidebar with five items, no bottom bar | 360: five 69 px items, scroll width 345, all builder controls 44 px high and wrapped; 1280: as expected | pass |
| E11 | Load the app, stop the API, open Treburi | "Treburile nu au putut fi încărcate." with the server reason and "Încearcă din nou" | as expected (a full reload with the API down shows the existing profile error first, as on the other pages) | pass |
| E12 | Click a room link, then the Room page | `/rooms/<id>`; the Room page keeps its ⋮ menus | `/rooms/kitchen`, 17 menus | pass |

The empty state was checked only by T8: the seeded households all have chores.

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
