---
task: chore-form-more-options
artifact: test-report
round: 1
tested_commit: aae733f
verdict: pass            # pass | fail
---

# Test report: chore-form-more-options, round 1

## Environment

- Node v24.15.0, OpenJDK 21.0.13, Windows 11 Pro; Firestore and Auth emulators in memory (`demo-household-cleaning`, no `emulator-data/` import), `seed:catalog` and `seed`; API and Vite dev server; Chromium through Playwright, signed in as `demo-apartment-1` (household zone Europe/Bucharest, today 2026-12-07)

## Automated tests

- Clean install (`npm ci` api and web), build (built; Vite chunk size warning only), test: API 143 passed, 0 failed, 0 skipped; web 136 passed, 0 failed, 0 skipped (19 files); lint: no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`checkForm with the room's appliances and today…`) | pass |
| T2 | yes (`newChoreBody has exactly the nine fields…`) | pass |
| T3 | yes (`choreChanges gives only the changed fields…`, `…sends a changed importance, a removed appliance and a picked due day…`) | pass |
| T4 | yes (`apiFieldErrors…`, `dueOn` and `applianceType` asserted) | pass |
| T5 | yes (`todayIn gives the household zone's day and addDays turns the year`) | pass |
| T6 | yes (`adds a chore: one POST with the nine fields…`) | pass |
| T7 | yes (`edits the more options: stored values shown…`) | pass |
| T8 | yes (`adds a chore linked to the oven with a due day…`) | pass |
| T9 | yes (`shows the due day message in the open section…`) | pass |
| T10 | yes (`opens the section… when the PATCH of a fixed chore answers 400 for dueOn`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T6, T7, E1, E5, E11 | pass |
| R2 | T7, E1, E5, E11 | pass |
| R3 | T6, E1, E11 | pass |
| R4 | T8, E2, E3 | pass |
| R5 | T1, T5, E1, E4, E5 | pass |
| R6 | T1, T9, E8 | pass |
| R7 | T2, T6, E2, E8 | pass |
| R8 | T3, T7, E5, E6, E7, E12 | pass |
| R9 | T10, E9 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `/rooms/kitchen` (EN, 1280 px), Add chore, open "More options" | collapsed at opening; header a `button type="button"`; Medium, Normal, Daily digest, None; notify offers 3 levels; appliance None + the 9 room appliances; date field `min` today, `max` +730 | collapsed; button, 52 px; Medium, Normal, Daily digest, None; Never/Daily digest/Push; None + 9 names; `min 2026-12-07`, `max 2028-12-06`, hint "Empty: due today." | pass |
| E2 | Pick the dishwasher, title "QA filter", Save without due day | one POST with exactly the nine fields, `applianceType: "dishwasher"`, no `dueOn`; due today | one POST 201 (network log), nine fields; API `nextDueAt` = 2026-12-07 local | pass |
| E3 | Dishwasher chip → Delete | the count includes the new chore | "Delete appliance and 3 chores"; API lists 3 dishwasher chores incl. "QA filter" | pass |
| E4 | Edit overdue "Curăță filtrul mașinii de vase" (due Dec 3), change only the title | stored values shown (Light, Normal, digest, dishwasher), hint with the current day; PATCH without `dueOn`, not blocked | "Light", "Normal", hint "Empty keeps the next due day: Dec 3, 2026."; PATCH `{"title":…}`, dialog closed | pass |
| E5 | Re-open the same chore's edit; choose High importance, Save | collapsed again; PATCH `{ importance }` | collapsed; PATCH `{"importance":3}`; API importance 3 | pass |
| E6 | Edit "Decalcifiază mașina de vase" (notify push): due day 2026-12-20, appliance None | PATCH with `applianceType: null` and `dueOn` | PATCH `{"applianceType":null,"dueOn":"2026-12-20"}`; API appliance null, next due Dec 20 | pass |
| E7 | Edit overdue "Șterge aragazul", pick today | PATCH `{ dueOn }`, badge Overdue → Today | PATCH `{"dueOn":"2026-12-07"}`; row "Today" | pass |
| E8 | Add "QA past": due 2026-12-01, collapse the section, Save; then 2028-12-07; then 2028-12-06 | message by the field, section open, no request for the first two; the third posts with `dueOn` | "Pick a day from today to 2 years ahead.", section open, 0 requests (both); 2028-12-06 POST 201 with `dueOn` | pass |
| E9 | Balcony: fridge added via API, page loaded, Add chore with Fridge, collapse section; fridge deleted via API (`cascade=true`), then Save | API 400 on `applianceType`, translated message by the appliance, section opens, dialog stays | 400 `fields.applianceType`; "Pick an appliance of this room or none." under Appliance, section open, dialog open | pass |
| E10 | 360 px, Romanian, edit a chore, open the section | toggles fit, ≥ 44 px, no horizontal scroll | all six buttons 44 px high; no page or card overflow; Importance wraps "Mare" to a second row (see known issues) | pass |
| E11 | Same dialog: focus the header, Enter, Space, Space | opens, closes, opens; no submit | opens, closes, opens; dialog open, 0 requests; Romanian texts, "Push" shown for the stored value, hint "…20 dec. 2026." | pass |
| E12 | Same dialog: change the title, press Enter in the title field | saves | PATCH `{"title":…}`, dialog closed | pass |
| E13 | Edit fixed "Șterge hota" (monthly on the 8th), pick 2026-12-09 | PATCH `{ dueOn }`; rescheduled to the first rule day on or after it | PATCH `{"dueOn":"2026-12-09"}`; API next due 2027-01-08 local | pass |

A real 400 `dueOn` on a fixed chore could not be produced (every seeded rule has a day in the window); T10 covers it with a mocked answer, and E9 checks the same path with a real 400. The done one-off case of R8 is covered by T3 (the diff) and the existing API behaviour (D71).

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| At 360 px in Romanian the Importance toggle wraps its third button ("Mare") to a second row (Effort fits on one row); usable and 44 px, but uneven | minor (cosmetic) |

## Decision

Pass: continue with task-gitops.
