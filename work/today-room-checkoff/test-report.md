---
task: today-room-checkoff
artifact: test-report
round: 1
tested_commit: 76ddacc
verdict: fail            # pass | fail
---

# Test report: today-room-checkoff, round 1

## Environment

- Node.js v24.15.0, Windows 11 Pro (10.0.26300), OpenJDK 21.0.13 (Temurin); Firebase emulators (Firestore 8080, Auth 9099, project `demo-household-cleaning`) with `run seed:catalog` and `run seed`; API and web dev servers from `AGENTS.md`; Chromium through Playwright, signed in as `demo-apartment-1` (Varvara Gavrila), household `demo-apartment`

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build: built (Vite's chunk size warning only)
- API (`npm --prefix api test`): 143 passed, 0 failed, 0 skipped
- Web (`npm --prefix web run test:unit -- --run`): 173 passed, 0 failed, 0 skipped (23 files); the intermittent failure from `dev-log.md` (review F3) did not recur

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
| T9 | yes (`TodayView.spec.js:590`) | pass |
| T10 | yes (`TodayView.spec.js:618`) | pass |
| T11 | yes (`TodayView.spec.js:638`) | pass |
| T12 | yes (`TodayView.spec.js:679`) | pass |
| existing tests | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T8, E1 | pass |
| R2 | T1, T12, E1, E10, E11 | pass |
| R3 | T8, E2 | pass |
| R4 | T2, T8, E2 | pass |
| R5 | T3, T9, E4 | pass |
| R6 | T3, T4, T11, E3, E4 | pass |
| R7 | T6, T8, E4 | pass |
| R8 | T5, T9, E4, E6, E7 | pass |
| R9 | T7, T10, E5, E8 | pass |
| R10 | T11, E9 | pass |
| R11 | T8, E12, E13 | fail (FAIL-1) |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | On `/`, press "Check off a room", open the room select | dialog with a room select; the rooms with chores | dialog opens; the chores GET runs on opening; 7 rooms, sorted (Baie … Sufragerie) | pass |
| E2 | Pick Bucătărie | every chore of the room, due ones ticked Done | 17 rows, as many as the API's kitchen chores (including those of `demo-apartment-2`/`-3` and unassigned); the 7 overdue/today rows ticked with Done active, the 10 upcoming unticked; each row has title and due chip | pass |
| E3 | Untick one, set "Spală pe jos" to Skip, minutes `601`, Save; then `2.5`, Save | field error, no request | "Give a whole number from 0 to 600." by the field both times; no POST | pass |
| E4 | Minutes `45`, double-click Save | one POST with 5 done, 1 skipped, `minutes: 45`; dialog closes; plan GET; notice | one POST, body as expected, 201; dialog closed; one plan GET; snackbar "Bucătărie: 5 done, 1 skipped" with Undo; minutes split 5/5/10/5/20 by the API | pass |
| E5 | Undo in that snackbar | one DELETE per completion, then the plan | 6 DELETEs (204), then one plan GET; the Kitchen rows are back in the plan | pass |
| E6 | Complete `kitchen--stove-wipe` through the API, then tick it with the due chores and Save | notice with "already recorded" | "Bucătărie: 6 done, 0 skipped, 1 already recorded today" with Undo; the stove was not pre-ticked (no longer due) | pass |
| E7 | Open again (fresh load), tick only the stove, Save | 200, 0 counts, no Undo | nothing pre-ticked; "Bucătărie: 0 done, 0 skipped, 1 already recorded today", no Undo button | pass |
| E8 | Hol, 3 chores saved; delete the first completion through the API, force a 500 on the second DELETE (browser route), Undo | all DELETEs sent, 404 counts as undone, one refresh, one error | DELETE 404, 500, 204 in order, then one plan GET; "The check-off could not be undone. Try again." shown once | pass |
| E9 | Sufragerie, 1 ticked, minutes 30: POST forced to 500, then aborted (network), then a 400 with `fields.minutes` | dialog stays with its ticks; translated error; minutes error by the field | 500 and network: dialog open, tick kept, "The room could not be recorded. Try again."; 400: the translated range text by the field, no alert; Today unchanged | pass |
| E10 | Chores GET forced to 500, open the dialog, then Retry (unforced) | translated error with Retry; Retry loads | "The chores could not be loaded." and "Try again"; Retry shows the room select | pass |
| E11 | Chores GET delayed 1.5 s, open the dialog | loading state | "Se încarcă…" with a progress indicator, then the select | pass |
| E12 | RO, 360×740, Sufragerie, two rows ticked; measure | Romanian texts; controls ≥ 44 px; no sideways scroll; toggle under the title; named controls | every text Romanian ("Bifează o cameră", "Gata", "Sari peste", "Timp total (min, opțional)", "Renunță", "Salvează"); checkbox input 44×44, toggle buttons and actions 44 px high; document 360 px wide, card without overflow; toggle below the title; checkbox `aria-label` and the toggle's "Starea pentru <title>" | pass |
| E13 | Look at the same dialog (screenshot) | each row shows a checkbox, ticked or not | no checkbox is drawn: an empty 44 px space before every title; ticked and unticked rows differ only by the Done/Skip toggle | fail |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| FAIL-1 | The `v-checkbox` in `RoomCheckoffDialog.vue:143` is invisible. Vuetify draws it with the font icons `mdi-checkbox-marked` / `mdi-checkbox-blank-outline`, but the app loads no icon font (D32: no icon package), so the `<i>` element has no glyph (`::before` content `none`). The user cannot see what is ticked or that a row can be ticked; the unit tests (jsdom) cannot catch it. It needs a checkbox icon source that fits D32 | Start the app (`AGENTS.md`), Today → "Check off a room" → pick any room: no box before the titles | major |

## Known issues to record

| Description | Severity |
| --- | --- |
| Vuetify's built-in icons are not drawn anywhere in the app (no icon font, D32): for example the `v-select` dropdown arrow is missing in this dialog and in the existing room, appliance and chore dialogs; the selects still open by click and keyboard | minor |
| After a failed Undo, "The check-off could not be undone." stays on Today while the user opens and uses the room dialog again (seen in E9, E10); existing behavior of the Today undo error | minor |

## Decision

fail: back to task-development for FAIL-1. Every other criterion passed; R11 fails only on the invisible checkbox.
