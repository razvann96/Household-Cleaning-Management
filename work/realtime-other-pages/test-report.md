---
task: realtime-other-pages
artifact: test-report
round: 1
tested_commit: 2eba00a
verdict: pass            # pass | fail
---

# Test report: realtime-other-pages, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro (10.0.26300), OpenJDK 21.0.13
- Firebase emulators (Firestore 8080, Auth 9099, Storage 9199), project `demo-household-cleaning`, in memory (no import or export); catalog and demo data written by `seed:catalog` and `seed`
- Exploratory UI: Playwright 1.65 headless Chromium (`ro-RO`, Europe/Bucharest) against the Vite dev server and the API; the other session wrote through the API with the same account's ID token (another device)

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build: succeeds; lint: no problems
- Test command: API 263 passed, 0 failed, 0 skipped; web 505 passed (62 files), 0 failed, 0 skipped, no unhandled errors, no Vue warnings
- e2e: not rerun (1 passed at `df913cc`, dev-log; no code change since, review confirms)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`firestore-rules-members.test.js`, "let a member get and list the rooms…") | pass |
| T2 | yes (`householdListener.spec.js`, "with rooms, listens to the chores and to all the rooms…") | pass |
| T3 | yes (`rooms.spec.js`, "rooms store refresh", 2 tests) | pass |
| T4 | yes (`chores.spec.js`, "chores store refresh", 2 tests) | pass |
| T5 | yes (`RoomsView.spec.js`, "live updates": listen/new room/error, unmount) | pass |
| T6 | yes (`RoomsView.spec.js`, "stops on a household switch…") | pass |
| T7 | yes (`RoomView.spec.js`, "follows the household's changes live…") | pass |
| T8 | yes (`ChoresView.spec.js`, "follows the household's changes live…") | pass |
| T9 | yes (`TodayView.spec.js` 38 tests, existing `householdListener.spec.js` tests, unchanged) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, check E10 | pass |
| R2 | T2, checks E1–E5 | pass |
| R3 | T3, T4, checks E1–E5 (no spinner) | pass |
| R4 | T5, checks E1, E2 | pass |
| R5 | T7, checks E3, E4 | pass |
| R6 | T8, checks E5, E6 | pass |
| R7 | T5 (paused), T7, T8, checks E1, E3, E4, E5, E7 (Live) | pass |
| R8 | T5 (unmount), T6 (household switch), check E9 | pass |
| R9 | T9, check E7 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | New account, Studio household, `/rooms` open; other session `POST /rooms` (bathroom, "Baie test live") | chip "Actualizat live"; new card without reload or spinner | chip Live; card shown after 1.1 s, 4 → 5 cards, no spinner, URL unchanged | pass |
| E2 | On Rooms, other session renames a room (`PATCH /rooms/:id`) | new name shows | shown after 1.1 s, no spinner | pass |
| E3 | Room page open; other session renames a chore of the room | chip Live; new title shows | shown after 1.1 s, no spinner | pass |
| E4 | Room page of the new room open; other session `DELETE /rooms/:id?cascade=true` | "not found" state | "Camera nu a fost găsită" after 1.4 s, chip still shown; (without `cascade` the API answers 409, as designed) | pass |
| E5 | `/chores?room=<id>&sort=title`; other session renames a chore of that room | row updates; URL unchanged | row updated after 1.1 s, URL identical, no spinner | pass |
| E6 | Same page; other session renames a chore of another room | not shown; filter stays | not shown, URL identical | pass |
| E7 | Open Today | chip "Actualizat live" (R9) | Live | pass |
| E8 | Console errors over E1–E9 | none | 0 | pass |
| E9 | Leave Rooms for Settings, then a room rename elsewhere | no chip on Settings, no error | no chip, no console error | pass |
| E10 | Firestore emulator REST on `households/demo-apartment/rooms` with emulator ID tokens | member get/list 200; non-member get/list, signed-out list, member create/patch/delete, `rooms/kitchen/appliances` 403 | exactly as expected | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None new (KI-realtime-today-1, -3 and -4 now also apply to Rooms, Room and All chores, as `scope.md` states) | |

## Decision

Pass: every test passes and every acceptance criterion is met. Continue with task-gitops.
