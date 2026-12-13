---
task: ui-gestures
artifact: test-report
round: 1
tested_commit: 9b11788
verdict: pass            # pass | fail
---

# Test report: ui-gestures, round 1

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13.1, Windows 11 Pro; Firebase emulators (Firestore, Auth, Storage, project `demo-household-cleaning`, in memory) with `run seed:catalog` and `run seed`; API and Vite dev server from `AGENTS.md`
- Browser checks: Playwright Chromium, 360 × 740 viewport, touch emulation on (`maxTouchPoints` 5), real touch events through CDP `Input.dispatchTouchEvent`; signed in as `demo-apartment-1`. No real phone.

## Automated tests

- Clean install (`npm ci` in both parts), build: succeeds; lint: no problems
- Test command: API 257 passed, 0 failed, 0 skipped; web 450 passed, 0 failed, 0 skipped (59 files)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`ChoreRow.spec.js`) | pass |
| T2 | yes (`PlanRow.spec.js`) | pass |
| T3 | yes (`PlanRow.spec.js`) | pass |
| T4 | yes (`PlanRow.spec.js`) | pass |
| T5 | yes (`PlanRow.spec.js`) | pass |
| existing Today, Room, All chores, ChoreRow specs | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E9, E10 | pass |
| R2 | T2, E1, E2 | pass |
| R3 | T3, E3, E4, E5, E8 | pass |
| R4 | T4, E3, E6, E7 | pass |
| R5 | T5, E11 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Today: hold the title area of a plan row 650 ms | menu Partial, Skipped, Postponed, Yesterday; no text selected | "Făcută parțial", "Sari peste", "Amână…", "Am făcut-o ieri"; selection empty | pass |
| E2 | Today: 150 ms tap on a plan row | nothing | no menu, no request | pass |
| E3 | Swipe right +100 px on a 313 px row (below 40%) | row follows over "Gata" backdrop, snaps back, nothing recorded | mid-drag `translateX(100px)`, backdrop "Gata"; after release `translateX(0px)`, no request | pass |
| E4 | Swipe right +160 px (above 40%) | Done recorded, Undo snackbar | one `POST …/completions`, row left the plan, snackbar "Șterge blaturile: gata · Adaugă poză · Anulează" | pass |
| E5 | Swipe right +160 px, then press "Anulează" | Done undone | `POST` then `DELETE …/completions/<id>`; row back in the plan | pass |
| E6 | Swipe left −150 px | row never moves, nothing recorded | `translateX(0px)` throughout, no backdrop, no request | pass |
| E7 | Mostly vertical drag (+30 x, −200 y) starting on a plan row | page scrolls, row stays | `scrollY` 0 → 225, `translateX(0px)`, no request | pass |
| E8 | Diagonal rightward drag (+100 x, −40 y) on the title area | row follows; page does not scroll diagonally | `translateX(100px)`, `scrollY` stays 0 (142 px scrollable) | pass |
| E9 | Room page (`/rooms/kitchen`): hold a chore row 650 ms; then a vertical drag from another row | menu Edit, Delete, History; the drag scrolls and opens no menu | "Editează", "Șterge", "Istoric", no selection; drag: `scrollY` 235, no menu | pass |
| E10 | All chores page (`/chores`, 56 rows): hold a row 650 ms | nothing | no menu | pass |
| E11 | Delay POSTs 4 s; swipe a row (pending), then swipe it again and hold it 650 ms | while pending: no movement, no menu, no second request | Done shows its loader; second swipe `translateX(0px)`; no menu; one `POST` only | pass |
| E12 | Hold the Done button 700 ms | Done recorded, no menu | one `POST`, no menu; Undo restored the row | pass |
| E13 | Swipe starting on the Done button | row does not move (by design), nothing recorded | `translateX(0px)`, no request | pass |
| E14 | "Emulate prefers-reduced-motion: reduce", release a +100 px drag | row back at once | transition 0s; transform `matrix(…, 0, 0)` 30 ms after release (without reduce: 0.2s, still at 86 px) | pass |
| E15 | Touch emulation off: mouse drag +180 px and a 700 ms long click on a plan row | nothing | `translateX(0px)`, no menu, no request | pass |
| E16 | Review F3: two-finger rightward drag (+160 px) on a plan row | (not in scope) | row followed to 160 px and Done was recorded (`POST`); undone | known issue |
| E17 | Review F2: computed `touch-action` of the row content | `pan-y` | `pan-y`; pinch-zoom starting on a row not verified (no real multi-touch device) | known issue |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| A two-finger rightward drag on a Today plan row records Done (review F3; confirmed in E16) | minor |
| `touch-action: pan-y` on plan rows turns off pinch-zoom for gestures that start on a row, most of Today on a phone (review F2) | minor |
| At 360 px the Done button wraps to the start of the row's second line, so a right swipe that starts on the lower left of a row lands on Done and does not move the row (E13, by design per the plan) | minor |

## Decision

Pass: every test passes and every acceptance criterion is met in touch-emulated Chromium. The two-finger Done and the pinch-zoom limit were accepted as debt in the review but are not in `tech-debt.md` yet. Continue with task-gitops.
