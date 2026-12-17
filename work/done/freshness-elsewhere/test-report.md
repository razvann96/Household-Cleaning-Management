---
task: freshness-elsewhere
artifact: test-report
round: 2
tested_commit: dd0f4f3
verdict: pass            # pass | fail
---

# Test report: freshness-elsewhere, round 2

## Environment

- Node 24.15.0, Windows 11 Pro, OpenJDK 21.0.13; Firebase emulators (Firestore, Auth, Storage), in memory, with `seed:catalog` and `seed`; API and web dev servers with the example `.env` values; Chromium through Playwright

## Automated tests

- Since round 1 (`70d0f81`) only `web/src/components/FreshnessLine.vue` changed (one class, `a06d21a`), so the web part was rerun and the API part kept from round 1
- Clean install (`npm --prefix web ci`), build succeeded
- Test command: web 495 passed, 0 failed, 0 skipped (62 files); API 262 passed, 0 failed (round 1, no API change since)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass (round 1) |
| T2 | yes | pass (round 1) |
| T3 | yes | pass (round 1) |
| T4 | yes | pass (round 1) |
| T5 | yes | pass (round 1) |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |
| T9 | yes | pass |
| T10 | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, T3, E1 | pass |
| R2 | T2, T4, E3 | pass |
| R3 | T5, E2 | pass |
| R4 | T6, T9, E2, E5, E6, E12, E14 | pass (F1 fixed) |
| R5 | T7 (load error), E4 (`null`) | pass |
| R6 | T8, E5, E6 | pass |
| R7 | T10, E8, E9, E10, E13 | pass |
| R8 | T6, T9, T10, E2, E9, E11 | pass |

## Exploratory checks

E1 to E11 are from round 1, on code that round 2 changed only by the `ma-0` class; E12 is retested, E13 and E14 are new.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `GET .../plan/today` for `demo-apartment` and `demo-studio`, compared with a hand calculation over `GET .../chores` | equal scores | 75 okay and 79 okay, both equal to the hand calculation | pass (round 1) |
| E2 | `PATCH /api/me` away 17–19 Dec, then the plan and Today | `away` and `freshness` in the body; the line above the away card | body has both (75 okay); Today shows "Casa: 75 % · În regulă", `fresh-okay`, href `/rooms`, above the away card | pass (round 1) |
| E3 | every `demo-studio` chore set to `nextDueAt: null`, then the plan | `freshness: null` | `"freshness":null` | pass (round 1) |
| E4 | Today as `demo-studio-1` (no scheduled chore) | no home line | no `freshness-line`; "Nimic de făcut azi." | pass (round 1) |
| E5 | Today: "Gata" on an overdue chore, then "Anulează" | the score follows without a reload | 75 → 78 → 75 % | pass (round 1) |
| E6 | Today open; another member completes an overdue chore through the API | live refresh updates the line | 75 → 78 % | pass (round 1) |
| E7 | plan without a token, with a bad token, as a non-member | 401, 401, 403 | 401, 401, 403 | pass (round 1) |
| E8 | click the line, read Rooms' "Toată casa" | `/rooms`, same score | `/rooms`, 78 % · În regulă | pass (round 1) |
| E9 | `/rooms/kitchen`, then `/rooms/balcony` made overdue | under Rename and Delete; hand-calculated score and tint; not a link | 65 % · În regulă (hand calculation 65), `fresh-okay`; 0 % · Necesită atenție, `fresh-attention`; a `div`, right under the buttons | pass (round 1) |
| E10 | `/rooms/balcony` with both chores unscheduled | "No scheduled chores", no tint | as expected | pass (round 1) |
| E11 | switch to EN on the Room page and Today | English text | "0 % · Needs attention"; "Home: 76 % · Okay" | pass (round 1) |
| E12 | after a fresh `seed`, measure the Today line at 1104 px wide | a compact line, about 48 px (`pa-3`, `min-height` 44) | 49.6 px (24 px text, 12 px padding, borders); `<p>` margin 0; "Casa: 79 % · În regulă", `fresh-okay`, href `/rooms` | pass |
| E13 | measure the line on `/rooms/kitchen` | the same compact height, under the buttons, not a link | 49.6 px; `<p>` margin 0; a `div` right after "Redenumește / Șterge"; "58 % · În regulă", `fresh-okay` | pass |
| E14 | Today at 360 × 740 (phone) | still one line | 49.6 px high, 312.8 px wide; text on one line | pass |

Console errors: not read in round 2 (only the layout changed); round 1 saw only an unrelated favicon 404 and stale-session messages.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | F1 (round 1, 81.6 px line) is fixed by `a06d21a`: E12, E13 | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Pass: continue with task-gitops.
