---
task: ui-known-issue-fixes
artifact: test-report
round: 1
tested_commit: 1a75656
verdict: pass            # pass | fail
---

# Test report: ui-known-issue-fixes, round 1

## Environment

- Node 24.15.0, Windows 11 (10.0.26300), OpenJDK 21.0.13, firebase-tools 15.38.1; Vue 3.5.47, Vue Router 5.6.1, Vuetify 4.3.6
- Firestore, Auth and Storage emulators in memory (`demo-household-cleaning`, no import/export), `run seed` data; API and web dev servers with `.env` files copied from the examples (deleted afterwards)
- Exploratory checks in Chromium through Playwright, keyboard-driven, at 1280 px and 360 px

## Automated tests

- Clean install (`npm ci` in both parts), build: built; test: API 263 passed, 0 failed, 0 skipped; web 513 passed, 0 failed (62 files); lint: no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`awayPeriod.spec.js`: range rules, one picked day) | pass |
| T2 | yes (`AwayPeriodSettings.spec.js`: saves one picked day) | pass |
| T3 | yes (same: refuses an empty field) | pass |
| T4 | yes (same: hint in English and Romanian) | pass |
| T5 | yes (`App.spec.js`: `/rooms/a` in the sidebar `it.each`; bottom navigation on a Room page) | pass |
| T6 | yes (`RoomView.spec.js`: next row's menu, previous after the last) | pass |
| T7 | yes (same: Add chore after the only chore) | pass |
| T8 | yes (same: Cancel and 500 tests check no `deleted`, lines 1053, 1131) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, T2, E6 | pass |
| R2 | T3, E5 | pass |
| R3 | T4, E5, E6 | pass |
| R4 | T5, E1, E2, E9 | pass |
| R5 | T6, T7, E3, E4 | pass |
| R6 | T8, E7, E8 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | 1280 px: `/rooms`, open Baie (`/rooms/bathroom`) | only "Camere" has `aria-current="page"`, bold, primary colour | Camere: `page`, weight 700, rgb(42,103,98); the other five: none, 500, black | pass |
| E2 | 360 px: load `/rooms/kitchen` directly; then `/rooms`, `/chores` | bottom bar marks only Camere on both Rooms pages, only Treburi on `/chores`; no horizontal scroll | as expected | pass |
| E3 | Hol (3 chores), keyboard: focus the middle ⋮, Enter, ArrowDown to "Șterge", Enter, Tab to "Șterge treaba", Enter | focus on the next row's ⋮ | focus on "Acțiuni pentru Șterge pantofarul", `:focus-visible` true | pass |
| E4 | Same keyboard flow: last row of Baie (8 chores); then the only row left in Hol | previous row's ⋮; then Add chore | previous row's ⋮ (`:focus-visible`); then `add-chore` (`:focus-visible`) | pass |
| E5 | Settings › Absență, Save with an empty field | no request, "Alege prima și ultima zi." under the field | as expected; the Romanian hint shows before | pass |
| E6 | Click 22 once, Escape, Save; reload; switch to EN | one `PATCH /api/me` `{"away":{"from":"2026-12-22","to":"2026-12-22"}}`, 200, "Salvat."; kept after reload; English hint | as expected ("mar., 22 dec. – mar., 22 dec. · Urmează"; "One click picks a single day; …") | pass |
| E6b | One click on a past day (4 Dec), Save | refused on the client by the existing rules | "Perioada nu se poate încheia înainte de ieri.", no request | pass |
| E7 | Delete dialog, Cancel (Enter on the focused "Renunță") | no focus move to a neighbour; the row stays | row stays; focus on `<body>` (same on `main`, see Known issues) | pass |
| E8 | DELETE answered 500 (route stubbed in the browser) | dialog stays open with the error, row stays, no focus move | "Treaba nu a putut fi ștearsă. Serverul a avut o problemă. …", focus stays on "Șterge treaba" | pass |
| E9 | `/rooms/x`; sign out, open `/rooms/kitchen` and `/rooms` | not-found page with Camere current; both redirect to sign-in (guard reads the parent's meta) | "Camera nu a fost găsită", Camere current; `/sign-in?redirect=/rooms/kitchen`, `/sign-in?redirect=/rooms` | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| After Cancel or Escape in the chore delete dialog, the focus lands on `<body>`, not on the ⋮ that opened it (the scope's R6 assumed the ⋮). Same on `main` (checked with the keyboard on `/rooms/bathroom`), so it is not caused by this task | minor (accessibility) |

## Decision

Pass: continue with task-gitops.
