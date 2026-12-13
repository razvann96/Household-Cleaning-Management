---
task: chores-list-filters
artifact: test-report
round: 1
tested_commit: 81c5fa7
verdict: pass            # pass | fail
---

# Test report: chores-list-filters, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro, Temurin JDK 21.0.13; Firestore, Auth and Storage emulators (`demo-household-cleaning`, in memory, no import or export) after `run seed:catalog` and `run seed`; `api/.env` and `web/.env.local` from the examples (removed afterwards); Chromium through Playwright, signed in as `demo-apartment-1` (56 chores, 7 rooms, 3 members; 10 overdue, 3 today, 43 upcoming)

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build (built), test: API 257 passed, 0 failed, 0 skipped; web 459 passed, 0 failed, 0 skipped (60 files)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`choreFilters.spec.js`, two tests) | pass |
| T2 | yes (two tests) | pass |
| T3 | yes | pass |
| T4 | yes (`ChoresView.spec.js`) | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes (`locales.spec.js`, `pages` parity) | pass |
| T9 | yes (the five earlier page tests and every other suite) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, T3, E1 | pass |
| R2 | T1, T5, T6, E2, E9 | pass |
| R3 | T1, T5, E3, E4, E8 | pass |
| R4 | T1, T4, E2, E5 | pass |
| R5 | T2, T4, T5, E1, E4, E6 | pass |
| R6 | T2, T7, E7 | pass |
| R7 | T7, E7 | pass |
| R8 | T5, T8, E3, E9, E10 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | On `/chores` open the room select, pick "Bucătărie" | rooms by name in ro order; only the 17 kitchen chores; URL `?room=kitchen`; no history entry | Baie, Balcon, Birou, Bucătărie, Dormitor, Hol, Sufragerie; 17 rows; `?room=kitchen`; `history.length` unchanged | pass |
| E2 | Then assignee "Oricine (comun)", then chip Întârziată | 3 kitchen pool chores, then the 1 overdue one ("Decalcifiază espressorul", as the API data) | 3, then 1; URL `room=kitchen&assignee=pool&due=overdue` | pass |
| E3 | Chip Întârziată: `role`, `aria-pressed` before and after the click; add chip Azi | `button`, `false` → `true`; `due=overdue,today` | as expected | pass |
| E4 | Clear room and assignee with their clear icons, then reload | 13 chores (10 overdue + 3 today, only those badges); reload keeps URL, list and both chips pressed | 13 rows, badges Întârziată/Azi only; after reload the same | pass |
| E5 | Open `?sort=-minutes&room=kitchen&assignee=pool`; then on `?room=kitchen&due=overdue` flip the sort | minutes descending, select shows Bucătărie; sort change keeps the filters | 15, 15, 10; URL `room=kitchen&due=overdue&sort=-due` | pass |
| E6 | `/rooms` → nav "Treburi", four chip changes, Back, Forward | Back leaves the page; Forward restores the last filters | Back → `/rooms`; Forward → `?due=overdue,upcoming` | pass |
| E7 | `?sort=room&due=bogus&room=gone&assignee=nobody`, then "Șterge filtrele" | no chip on, both selects "Nu mai există", "Nicio treabă nu se potrivește filtrelor."; Clear → 56 chores, `?sort=room` | as expected; button 44 px high | pass |
| E8 | Temporary one-off chore completed through the API (due `null`), chip Neprogramată; repeated keys `?room=bathroom&room=kitchen&due=today&due=overdue` | only that chore, `?due=none`; first values count: Baie + Azi (0 such chores in the data) | as expected | pass |
| E9 | Switch to EN at 360 px | "Room", "Assigned to", caption "Due", chips Overdue / Today / Upcoming / Not scheduled, "Shared pool" first, "(you)" on the caller, "No longer available", "No chores match the filters.", "Clear filters" | as expected; no horizontal scroll (scroll width 360) | pass |
| E10 | Sizes at 360 px (RO and EN) and keyboard | chips and clear icons at least 44 px high (VUE-6); Space and Enter toggle a focused chip | chips 44 px high (RO "Azi" 43 px wide, EN ≥ 61 px); clear icons 44 × 44; Space set `due=today`, Enter removed it | pass |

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
