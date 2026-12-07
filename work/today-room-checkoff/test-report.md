---
task: today-room-checkoff
artifact: test-report
round: 2
tested_commit: 957abc6
verdict: pass            # pass | fail
---

# Test report: today-room-checkoff, round 2

## Environment

- Node.js v24.15.0, Windows 11 Pro (10.0.26300), OpenJDK 21.0.13 (Temurin); Firebase emulators (Firestore 8080, Auth 9099, project `demo-household-cleaning`), fresh, with `run seed:catalog` and `run seed`; API and web dev servers from `AGENTS.md` (`api/.env` and `web/.env.local` from the examples, deleted afterwards); Chromium through Playwright, signed in as `demo-apartment-1` (Varvara Gavrila), household `demo-apartment`

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build: built (Vite's chunk size warning only)
- API (`npm --prefix api test`): 143 passed, 0 failed, 0 skipped
- Web (`npm --prefix web run test:unit -- --run`): 174 passed, 0 failed, 0 skipped (23 files); the intermittent failure from `dev-log.md` (review F3) did not recur

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`roomCheckoff.spec.js:14`) | pass |
| T2 | yes (`roomCheckoff.spec.js:24`) | pass |
| T3 | yes (`roomCheckoff.spec.js:35`) | pass |
| T4 | yes (`roomCheckoff.spec.js:49`) | pass |
| T5 | yes (`roomCheckoff.spec.js:57`) | pass |
| T6 | yes (`plan.spec.js:150`) | pass |
| T7 | yes (`plan.spec.js:183`) | pass |
| T8 | yes (`TodayView.spec.js:544`) | pass |
| FAIL-1 test | yes (`TodayView.spec.js:590`) | pass |
| T9 | yes (`TodayView.spec.js:604`) | pass |
| T10 | yes (`TodayView.spec.js:632`) | pass |
| T11 | yes (`TodayView.spec.js:652`) | pass |
| T12 | yes (`TodayView.spec.js:693`) | pass |
| existing tests | yes | pass |

## Acceptance criteria

Round 2 changed only the checkbox icons (`678b39b`); R1–R10 rest on the round 1 checks (E1–E11) plus the unchanged tests, and E15 repeats the save and undo path.

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T8, E1 | pass |
| R2 | T1, T12, E1, E10, E11 | pass |
| R3 | T8, E2, E14 | pass |
| R4 | T2, T8, E2, E14 | pass |
| R5 | T3, T9, E4, E15 | pass |
| R6 | T3, T4, T11, E3, E4 | pass |
| R7 | T6, T8, E4 | pass |
| R8 | T5, T9, E4, E6, E7, E15 | pass |
| R9 | T7, T10, E5, E8, E15 | pass |
| R10 | T11, E9 | pass |
| R11 | T8, FAIL-1 test, E12, E14, E16 | pass |

## Exploratory checks

E1–E12 passed in round 1 (tested commit `76ddacc`) and are not repeated; E13 (the failed visual check) is replaced by E14.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E14 | RO, 360×740, "Bifează o cameră" → Bucătărie; measure and screenshot; click an unticked row, press Space on a ticked one | every row draws a box, a tick on ticked rows only; 44 px; no sideways scroll | 17 rows, each with a 24 px SVG inside a 44×44 control; the 7 due rows show a box with a tick in the primary color, the 10 others an empty box; clicking ticks it (tick and Done/Skip toggle appear), Space unticks (tick and toggle go); focus ring visible; document 360 px wide | pass |
| E15 | Save the 7 ticked Kitchen chores, then Undo in the snackbar | one POST, plan GET, notice; one DELETE each, plan GET | POST `rooms/kitchen/completions`, plan GET, "Bucătărie: făcute: 7, sărite: 0"; Undo: 7 DELETEs, then plan GET | pass |
| E16 | Look at the navigation at 360 px (bottom bar) and 1280 px | the four icons as before the `svgIcon` move | Azi, Camere, Istoric, Setări each draw a 24×24 SVG icon at both widths | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

FAIL-1 (round 1, invisible checkbox): fixed in `678b39b`, verified by E14.

## Known issues to record

| Description | Severity |
| --- | --- |
| Vuetify's built-in icons are not drawn anywhere in the app (no icon font, D32): for example the `v-select` dropdown arrow is missing in this dialog and in the existing room, appliance and chore dialogs; the selects still open by click and keyboard (round 1) | minor |
| After a failed Undo, "The check-off could not be undone." stays on Today while the user opens and uses the room dialog again (seen in E9, E10); existing behavior of the Today undo error (round 1) | minor |

## Decision

pass: continue with task-gitops. Every test passes and every acceptance criterion is met; FAIL-1 is fixed.
