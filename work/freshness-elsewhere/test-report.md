---
task: freshness-elsewhere
artifact: test-report
round: 1
tested_commit: 70d0f81
verdict: fail            # pass | fail
---

# Test report: freshness-elsewhere, round 1

## Environment

- Node 24.15.0, Windows 11 Pro, OpenJDK 21.0.13; Firebase emulators (Firestore, Auth, Storage), in memory, with `seed:catalog` and `seed`; API and web dev servers; Chromium through Playwright

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build succeeded
- Test command: API 262 passed, 0 failed, 0 skipped; web 495 passed, 0 failed (62 files)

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

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, T3, E1 | pass |
| R2 | T2, T4, E3 | pass |
| R3 | T5, E2 | pass |
| R4 | T6, T9, E2, E5, E6, E12 | fail (F1: the line is not compact); text, tint and link pass |
| R5 | T7 (load error), E4 (`null`) | pass |
| R6 | T8, E5, E6 | pass |
| R7 | T10, E8, E9, E10 | pass (same height gap as F1, through the same component) |
| R8 | T6, T9, T10, E2, E9, E11 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `GET .../plan/today` for `demo-apartment` and `demo-studio`, compared with a hand calculation over `GET .../chores` | equal scores | 75 okay and 79 okay, both equal to the hand calculation | pass |
| E2 | `PATCH /api/me` away 17–19 Dec, then the plan and Today | `away` and `freshness` in the body; the line above the away card | body has both (75 okay); Today shows "Casa: 75 % · În regulă", `fresh-okay`, href `/rooms`, above the away card | pass |
| E3 | every `demo-studio` chore set to `nextDueAt: null`, then the plan | `freshness: null` | `"freshness":null` | pass |
| E4 | Today as `demo-studio-1` (no scheduled chore) | no home line | no `freshness-line`; "Nimic de făcut azi." | pass |
| E5 | Today: "Gata" on an overdue chore, then "Anulează" | the score follows without a reload | 75 → 78 → 75 % | pass |
| E6 | Today open; another member completes an overdue chore through the API | live refresh updates the line | 75 → 78 % | pass |
| E7 | plan without a token, with a bad token, as a non-member | 401, 401, 403 | 401, 401, 403 | pass |
| E8 | click the line, read Rooms' "Toată casa" | `/rooms`, same score | `/rooms`, 78 % · În regulă | pass |
| E9 | `/rooms/kitchen`, then `/rooms/balcony` made overdue | under Rename and Delete; hand-calculated score and tint; not a link | 65 % · În regulă (hand calculation 65), `fresh-okay`; 0 % · Necesită atenție, `fresh-attention`; a `div`, right under the buttons | pass |
| E10 | `/rooms/balcony` with both chores unscheduled | "No scheduled chores", no tint | as expected | pass |
| E11 | switch to EN on the Room page and Today | English text | "0 % · Needs attention"; "Home: 76 % · Okay" | pass |
| E12 | measure the Today line | a compact line, about 48 px (`pa-3`, `min-height` 44) | 81.6 px: the `<p>` keeps its 16 px top and bottom browser margin | fail |

Console errors seen: a favicon 404 and two `securetoken` 400s from a session left over in the browser profile, before sign-in; not related to the task.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| F1 | `FreshnessLine.vue`: the `<p class="font-weight-medium">` keeps the browser's 16 px top and bottom margin, so the line is 81.6 px tall, not one compact line (R4). The Room page shows the same gap. A margin class on the `<p>` (for example `ma-0`) fixes it | sign in as `demo-apartment-1` after `run seed`, open `/`, measure `[data-testid="freshness-line"]` (81.6 px; `<p>` margin `16px 0px`) | low |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Fail, by the user's choice: back to task-development for F1, then task-code-review and task-testing again.
