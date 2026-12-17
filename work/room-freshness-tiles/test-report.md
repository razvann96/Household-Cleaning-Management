---
task: room-freshness-tiles
artifact: test-report
round: 1
tested_commit: c413b76
verdict: pass            # pass | fail
---

# Test report: room-freshness-tiles, round 1

## Environment

- Node.js 24.15.0, npm 11.12.1, Windows 11 Pro (10.0.26300), OpenJDK 21.0.13, firebase-tools 15.38.1
- Firebase emulators (Firestore, Auth, Storage) in memory for project `demo-household-cleaning`, catalog and demo data seeded; API on 3000 and Vite dev server on 5173 with the Playwright config's environment; Chromium through the Playwright browser tool
- Test household: a new Google (emulator) account, "Garsonieră" template plus the rooms Birou and Dormitor added through `POST .../rooms`; due days set in the emulator with the Admin SDK (the API accepts no past `dueOn`): Birou = one overdue chore (importance 3), one upcoming (importance 1), one unscheduled; Dormitor = all four unscheduled

## Automated tests

- Clean install (`npm ci` in both parts), build (succeeds), lint (no problems)
- Test command: web 491 passed, 0 failed, 0 skipped (62 files); API 257 passed, 0 failed, 0 skipped on the second run (the first run failed `test/health-ready.test.js` at file level without a failing subtest; the file passed alone and in the rerun; no API change on this branch, see known issues)
- e2e: 1 passed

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

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1 | pass |
| R2 | T2, E1, E2 | pass |
| R3 | T3, T5, E2, E9 | pass |
| R4 | T4, E1 | pass |
| R5 | T5, E2, E3, E4 | pass |
| R6 | T6, E1, E2 | pass |
| R7 | T7, E7, E8 | pass |
| R8 | T8, T9, E4, E6 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Demo household `demo-apartment` (seeded, 56 chores): scores recomputed by hand from `GET .../chores` (due × importance) and by `freshnessOf` | both agree | Baie 76, Balcon 100, Birou 67, Bucătărie 65, Dormitor 77, Hol 100, Sufragerie 92, home 75 % in both | pass |
| E2 | Test household, Rooms in RO, Teal light | values recomputed from the API: Baie 95, Birou 25 (Necesită atenție), Bucătărie 67, Dormitor none, Hol 100, Sufragerie 92; home 80 % · Proaspătă, 1 room needing attention | as expected; Dormitor "Nicio treabă programată", no tint; home sheet "Toată casa / 80 % · Proaspătă / 1 cameră necesită atenție" above the cards | pass |
| E3 | Classes and computed backgrounds of the cards (manual check from the plan) | `fresh-tint` + level class on scored cards, green / amber / red tint, `need-*` edge kept | Fresh 229,237,229; Okay 241,234,224; Attention 246,229,228; Dormitor white with no class; need edges kept (screenshot) | pass |
| E4 | Teal, Sage, Lavender × light, dark (`PATCH /api/me` theme, as the Appearance buttons send); lowest contrast of any text on each tinted card, with the computed colour and opacities | ≥ 4.5:1, subtitle at full opacity on tinted cards | tinted: 13.65–13.91 (light), 12.63–13.39 (dark); untinted card 4.30 (light), 8.66–8.91 (dark) | pass |
| E5 | Hover and keyboard focus on the tinted Birou card | Vuetify overlay still shows | overlay opacity 0 → 0.04 on hover, 0.12 on `:focus-visible` | pass |
| E6 | Switch to EN | English texts | "Whole home / 80 % · Fresh / 1 room needs attention"; cards "95 % · Fresh", "25 % · Needs attention", "67 % · Okay", "No scheduled chores" | pass |
| E7 | Chores request answered 500 (intercepted) | rooms listed, no score, tint or home sheet | 6 cards, 0 `room-freshness`, 0 `home-freshness`, 0 `.fresh-tint`, 0 need lines | pass |
| E8 | Chores request held pending, then released | nothing until loaded, then everything | pending: 6 cards and no score, tint or home sheet; after: 6 lines, 6 tints, home sheet | pass |
| E9 | All chores of the test household unscheduled (Admin SDK), Rooms | no home sheet; every card "Nicio treabă programată", no tint (plan decision) | as expected | pass |
| E10 | 360 × 780 viewport | home sheet above the cards, no horizontal overflow | sheet 16–329 px, first card below it; page width 345 px | pass |

The API is unchanged, so no curl check or credential check applies; `docs/standards` TEST-8 keeps manual requests for endpoints only.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| Untinted room cards (no scheduled chores, or chores not loaded) keep the medium-emphasis subtitle at 4.30:1 in light mode in every palette (measured in E4); pre-existing, noted in the dev log | low |
| `api/test/health-ready.test.js` failed once at file level in the full API suite (no failing subtest reported, 4.4 s), then passed alone and in a full rerun; possibly flaky | low |
| In dark mode the Needs attention tint (light error colour, 12 % over the dark surface) reads grey more than red; the level text carries the meaning | low |

## Decision

Pass: continue with task-gitops.
