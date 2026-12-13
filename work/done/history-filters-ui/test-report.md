---
task: history-filters-ui
artifact: test-report
round: 2
tested_commit: 8875088
verdict: pass            # pass | fail
---

# Test report: history-filters-ui, round 2

## Environment

- Node.js 24.15.0, Windows 11 Pro (10.0.26300), OpenJDK 21.0.13; Firestore, Auth and Storage emulators (project `demo-household-cleaning`, in memory, not `emulator-data/`), seeded with `seed:catalog` and `seed`; Chromium through Playwright, signed in as a `demo-apartment` member; `api/.env` and `web/.env.local` from the examples (deleted after testing)

## Automated tests

- Clean install (`npm ci` in both parts), build: built; lint: no problems (API and web)
- Test command: API 257 passed, 0 failed, 0 skipped; web 434 passed, 0 failed, 0 skipped (58 files)
- Code changed since round 1 (`f3fb8c8`): only `22887eb` (`HistoryFilters.vue` close label, one test); round 1's other checks are not repeated in full

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (2 tests in `history.spec.js`) | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes (`RoomView.spec.js`) | pass |
| T8 | yes (existing locale parity) | pass |
| T9 | yes (existing suites) | pass |
| R8 test (review F3) | yes | pass |
| F1 test (test round 1) | yes (chip `aria-label` with the app's Vuetify, no `console.warn`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T2, E1 (round 1), E16 | pass |
| R2 | T1, T3, E3 (round 1) | pass |
| R3 | T1, T3, E3, E11 (round 1) | pass |
| R4 | T2, T3, E2, E4 (round 1), E16 | pass |
| R5 | T1, T4, E2 (round 1), E16 | pass |
| R6 | T7, E5, E7 (round 1), E15 | pass |
| R7 | T5, E6, E8 (round 1), E15 | pass |
| R8 | R8 test, E4, E9 (round 1) | pass |
| R9 | T6, E5, E10 (round 1) | pass |
| R10 | T8, F1 test, E13 (round 1), E14 | pass |

## Exploratory checks

E1–E13 passed in round 1 on `f3fb8c8`; the only code change since then is the chip's `close-label`.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E14 | Recheck of F1: browser console (warnings and errors) while the chip renders in RO (from the Room menu), in EN (language switched, then a reload in EN) and back in RO | no intlify warnings; close button `aria-label` translated | 0 warnings, 0 errors in the whole session; `aria-label` "Arată tot istoricul" (RO), "Show the whole history" (EN), "Arată tot istoricul" again after switching back | pass |
| E15 | Room Bucătărie, ⋮ on "Șterge blaturile" → Istoric; close the chip; Back | `?choreId=…`, chip, only that chore; chip closes to the whole feed; Back to the room | `?choreId=kitchen--kitchen-wipe-counters`, chip "Treabă: Șterge blaturile" (EN "Chore: Șterge blaturile"), 20 rows; after close `/history`, chip gone; Back → `/rooms/kitchen` | pass |
| E16 | History, pick Bucătărie, scroll to the end, reload | URL `?roomId=kitchen`, every later page carries the filter, filter kept after reload | `?roomId=kitchen`; 6 requests `?roomId=kitchen&after=…`, then "…tot istoricul"; after reload the select shows Bucătărie and one request `?roomId=kitchen` | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

Round 1 F1 (chip close label translated twice): fixed in `22887eb`, verified by E14.

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

pass: continue with task-gitops.
