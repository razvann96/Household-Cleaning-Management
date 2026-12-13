---
task: history-filters-ui
artifact: test-report
round: 1
tested_commit: f3fb8c8
verdict: fail            # pass | fail
---

# Test report: history-filters-ui, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro (10.0.26300), OpenJDK 21.0.13; Firestore, Auth and Storage emulators (project `demo-household-cleaning`, in memory, not `emulator-data/`), seeded with `seed:catalog` and `seed`; Chromium through Playwright, signed in as `demo-apartment-1`; `api/.env` and `web/.env.local` from the examples (deleted after testing)

## Automated tests

- Clean install (`npm ci` in both parts), build: built; lint: no problems (API and web)
- Test command: API 257 passed, 0 failed, 0 skipped; web 433 passed, 0 failed, 0 skipped (58 files)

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

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T2, E1 | pass |
| R2 | T1, T3, E3 | pass |
| R3 | T1, T3, E3, E11 | pass |
| R4 | T2, T3, E2, E4 | pass |
| R5 | T1, T4, E2 | pass |
| R6 | T7, E5, E7 | pass |
| R7 | T5, E6, E8 | pass |
| R8 | R8 test, E4, E9 | pass |
| R9 | T6, E5, E10 | pass |
| R10 | T8, E13 | pass (with failure F1: console warnings for the chip's close label) |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Open History, pick Bucătărie in the room select (options: the 7 rooms) | URL `?roomId=kitchen`, one first-page request with it, only kitchen rows, no new history entry | URL `?roomId=kitchen`; one request `…/completions?roomId=kitchen`; 20 rows, all Bucătărie; `history.length` unchanged (3) | pass |
| E2 | Scroll to the end with the room filter; compare with the API | every later request carries `roomId`, only kitchen rows, count = API | 6 requests `?roomId=kitchen&after=…`; 130 rows, all Bucătărie; API with the filter: 130; "Acesta este tot istoricul." | pass |
| E3 | Reload; then pick "Dna Janeta Iacob" in the person select | filter kept after reload; URL only `uid`, room select empty, only her rows | after reload one request `?roomId=kitchen`, select shows Bucătărie; then URL `?uid=demo-apartment-2`, room select empty, 20 rows all hers | pass |
| E4 | Measure and click the person select's clear icon; then Back | 44 × 44 target; URL without filter, whole feed; Back leaves History | icon 44 × 44 (wrapper 44 × 48, field 48 high); URL `/history`, request `…/completions`, rows from 6 rooms; Back → `/` (Today) | pass |
| E5 | Room page Bucătărie, ⋮ on "Decalcifiază mașina de vase" (menu: Editează, Șterge, Istoric; item 44 px high) → Istoric | `/history?choreId=…`, chip with the chore; no completions (API: 0) → filtered-empty message | `?choreId=kitchen--dishwasher-descale`, one request with it, chip "Treabă: Decalcifiază mașina de vase", "Nicio treabă pentru acest filtru." | pass |
| E6 | Close the chip; then Back | URL without filter, whole feed, chip gone; Back returns to the room | URL `/history`, request `…/completions`, 20 rows, no chip; Back → `/rooms/kitchen` | pass |
| E7 | ⋮ → Istoric on "Șterge blaturile" | only that chore's rows | `?choreId=kitchen--kitchen-wipe-counters`, chip "Treabă: Șterge blaturile", 20 rows all that chore (API: 56) | pass |
| E8 | Open that chore URL directly (chores store not loaded) | chip names the chore from the completion copy | "Treabă: Șterge blaturile" | pass |
| E9 | Open `?roomId=bad%20id`, clear the room select | load error with Retry, filter bar above it; clearing recovers | "Istoricul nu a putut fi încărcat. Unele date nu sunt valide…" + "Încearcă din nou"; select shows "Nu mai există"; after clearing: `/history`, 20 rows | pass |
| E10 | Open `?roomId=garage` (well-formed, unknown) | select readable, filtered-empty message | select "Nu mai există", "Nicio treabă pentru acest filtru." | pass |
| E11 | Open `?uid=demo-apartment-3&roomId=kitchen`; `?uid=a&uid=b` | first key in order roomId, uid, choreId; an array is ignored | one request `?roomId=kitchen`, room select Bucătărie, person empty; repeated `uid`: unfiltered request | pass |
| E12 | 360 × 780 viewport with the chip, then with a room | selects stacked, no horizontal scroll, chip and close button 44 px, clear icon 44 × 44 | selects 313 × 48 stacked (y 157, 213); `scrollWidth` 345 ≤ 360; chip 214 × 44, close 44 × 44 inside the chip; clear icon 44 × 44 | pass |
| E13 | Switch to EN: History with a chore filter (fresh load, no completions), Room ⋮ menu, person filter | English labels | "History", "Room", "Person", "Chore: a chore", "Nothing recorded for this filter."; menu "Edit, Delete, History"; "Sat, Dec 12" | pass |
| E14 | Browser console during E5–E13 | no warnings from this task's code | each chip render logs `[intlify] Not found 'Arată tot istoricul' key in 'ro' locale messages` (in EN: `'Show the whole history'`, plus a fallback warning); the close button's `aria-label` is still the right text | fail (F1) |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| F1 | `HistoryFilters.vue:100` passes `:close-label="t('history.filter.clearChore')"`, an already translated text; Vuetify's vue-i18n locale adapter (`plugins/vuetify.js`) translates `close-label` again as a message key, so every chip render logs intlify "Not found key" warnings (and a fallback warning in EN). The `aria-label` stays correct only through the missing-key fallback. Expected: pass the key, `close-label="history.filter.clearChore"`, so Vuetify translates it once | `start`, open `/history?choreId=<id>`, open the browser console | low |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

fail: back to task-development for F1 (user's choice, 2026-12-13).
