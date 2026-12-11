---
task: calendar-view-ui
artifact: test-report
round: 1
tested_commit: 4fad405
verdict: pass            # pass | fail
---

# Test report: calendar-view-ui, round 1

## Environment

- Node 24.15.0, Windows 11 Pro, OpenJDK 21.0.13.1; Firebase emulators (Firestore, Auth, Storage, in memory, project `demo-household-cleaning`) with `seed:catalog` and `seed`; API and web dev servers from `api/.env.example` / `web/.env.example`; Chromium driven by Playwright (MCP), signed in as `demo-apartment-2` (household `demo-apartment`, today `2026-12-11`, Europe/Bucharest)
- Preconditions: review `approved` at `f0369c6`; `git diff f0369c6 HEAD -- . ':!work'` empty

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build: succeeds; lint: no problems
- test: API 237 passed, 0 failed, 0 skipped; web 48 files, 359 passed, 0 failed, 0 skipped

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes (3 tests) | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |
| T9 | yes | pass |
| T10 | yes | pass |
| T11 | yes | pass |
| T12 | yes | pass |
| T13 | yes (en, ro) | pass |
| T14 | yes (`App.spec.js`: six sidebar links, five bottom links) | pass |
| T15 | yes | pass |
| fix `0641c18` regression test | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T5, T6, checks E1, E2, E6 | pass |
| R2 | T6, T7, checks E2, E14 | pass |
| R3 | T2, T8, checks E3, E4, E8, E9 | pass |
| R4 | T3, T9, checks E2, E12 | pass |
| R5 | T10, checks E5, E7, E13 | pass |
| R6 | T4, T11, check E6 | pass |
| R7 | T5, T12, checks E10, E11 | pass |
| R8 | T14, T15, checks E1, E14 | pass |
| R9 | T13, check E8 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | 1280 px: sidebar → Calendar | Calendar after Treburi; `/calendar` | sidebar Azi, Camere, Treburi, Calendar, Istoric, Setări; Today also shows a Calendar link; route `/calendar` | pass |
| E2 | Page opens (RO, desktop) | month view, grid range requested, entries on their days by kind | "decembrie 2026", Monday first, one request `from=2026-11-30&to=2027-01-03`; 186 entries (due 125, overdue 11, done 39, partial 6, skipped 2, postponed 3): past days completions only, due from 11 Dec on | pass |
| E3 | Next, Prev, Next, Today | adjacent month grids, back to December | `2026-12-28…2027-01-31` "ianuarie 2027", then `2026-11-30…2027-01-03` each time | pass |
| E4 | Day button 18, then Week, then Day | day view of 18 Dec; switch keeps the focus | day button 44×44; day `2026-12-18…2026-12-18` "vineri, 18 decembrie 2026", 9 entries 44 px high; week `2026-12-14…2026-12-20` "14–20 dec. 2026"; Day again 18 Dec; no `.v-calendar-daily__interval` | pass |
| E5 | Click a due entry (week view); browser Back | room page | `/rooms/bathroom`, heading "Baie"; Back → `/calendar` (month view again, by scope) | pass |
| E6 | Mine on, then off | mine + pool due, my completions; no request | 186 → 74 (due 51, overdue 6, done 13, partial 4), equal to the count computed from the API answer for `demo-apartment-2`; 0 new requests; off → 186 | pass |
| E7 | Tab through the page, Enter on the first entry | entry reachable by keyboard | 13th Tab focuses an entry link; Enter opens `/rooms/living-room` | pass |
| E8 | EN, then RO | English title, Sunday first, reload; back | EN "December 2026", SUN…SAT, `from=2026-11-29&to=2027-01-02`, "Month/Week/Day", "Mine only", "Today", aria-labels "Previous period", "Open the day 2026-12-18"; RO "decembrie 2026", LUN. first, `2026-11-30…2027-01-03` | pass |
| E9 | Next until disabled; Week, Day at the end; Today; Prev until disabled; Week | stops at today+729 / −364, no 400 | Next disabled after 24 steps, "decembrie 2028", `2028-11-27…2028-12-09`; Week `2028-11-27…2028-12-03`, Day `2028-12-01`; Prev disabled after 12 steps, `2025-12-12…2026-01-04`, Week `2025-12-12…2025-12-14`; no error at all; API answers 200 at both window ends | pass |
| E10 | Calendar answer 500 (route stub); Retry with the API back; request aborted; slow (2 s) answer | error with Retry, toolbar usable; loading | "Calendarul nu a putut fi încărcat. Serverul a avut o problemă…" + "Încearcă din nou", toolbar enabled; Retry shows 186 entries; abort: "…Serverul nu a putut fi contactat…"; slow: "Se încarcă…" with progress bar under the toolbar | pass |
| E11 | Empty answer (due/done stubbed empty); a delayed answer for February overtaken by Prev to January | empty text above the grid; stale answer dropped | "Nimic de făcut sau notat în această perioadă." above the empty grid; after the delayed answer arrived, January stays with only Dec/Jan cells filled | pass |
| E12 | Dark and light theme (system preference) | kinds distinct and readable | light: due #2A6762, overdue #B3261E, done #256B29, skipped/postponed #424242 with #EEE text; dark: #7CCFC4, #F2B8B5, #8BD39A, #C8C8C8 with black text; check icon on done/partial, alert icon on overdue | pass |
| E13 | Month cells with many entries (today: 14) | "+N more" or all entries | Vuetify grows the cell to show every entry; "+N more" never appeared, so its click could not be exercised (see Known issues) | pass |
| E14 | 360 px: Today → Calendar button; Day; Month | week view, no Calendar in the bottom navigation, no horizontal scroll | bottom navigation Azi, Camere, Treburi, Istoric, Setări; week `2026-12-07…2026-12-13` "7–13 dec. 2026", toolbar wraps, buttons 44 px high, page 345 px wide; Day `2026-12-11` readable; Month `2026-11-30…2027-01-03`, no overflow. Week entries are 31 px wide (see Known issues) | pass |
| E15 | Signed out, open `/calendar` | sign-in redirect | `/sign-in?redirect=/calendar` | pass |
| E16 | API with curl: no token, bad token, member of another household, 42-day grid | 401, 401, 403, 200 | 401, 401, 403, 200 | pass |

Console: only the errors of the stubbed 500 and aborted requests.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| At 360 px the default week view gives each day a ~31 px column (Vuetify keeps an empty ~60 px interval gutter on the left), so entry titles show only 1–2 letters ("Ș", "D…"); the kind still shows by colour and icon, and the Day view (one tap) reads well. Repro: 360 px, Today → Calendar | medium (usability) |
| "+N more" never appears in the real app: month cells grow to fit every entry (a busy day makes a tall row), so the `click:more` handler is untested by unit tests and could not be exercised manually; the 44 px day button remains the path to the day view | low |

## Decision

pass: every test passes and every acceptance criterion is met; continue with task-gitops. Review findings F1 and C2 (40 px week header button, 24 px month entries) are already destined for `docs/KNOWN_ISSUES.md`.
