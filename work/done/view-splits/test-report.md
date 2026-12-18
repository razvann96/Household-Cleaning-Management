---
task: view-splits
artifact: test-report
round: 1
tested_commit: 293aeca
verdict: pass            # pass | fail
---

# Test report: view-splits, round 1

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13.1, Windows 11 Pro; Firebase emulators (Firestore, Auth, Storage, project `demo-household-cleaning`, in memory) with `seed:catalog` and `seed`; API and Vite dev server from the example env files (temporary); Chromium via Playwright MCP

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`): succeeds; build: succeeds; lint: no problems
- test: 782 passed, 0 failed, 0 skipped (API 263; web 519 in 62 files); no `[Vue warn]` in the web run

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 `RoomView.spec.js` | yes, unedited | pass |
| T2 `TodayView.spec.js` | yes, unedited | pass (T1 + T2: 92 tests) |
| T3 every other test | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | S1, S2, T1, E1–E5 | pass |
| R2 | S1, S2, T2, E6–E8 | pass |
| R3 | T1–T3, S3, E1–E9 | pass |
| R4 | lint and build above | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| S1 | `wc -l` on the views | RoomView < 200, TodayView < about 180 | 169 and 175 (children 77 and 58) | pass |
| S2 | grep `TODO(TD-realtime-other-pages-1)` in RoomView, `PlanRow` in TodayView | no match | no match | pass |
| S3 | `git diff --stat main` on test files | empty | empty; production diff 4 files, +150 / -104 | pass |
| E1 | `/rooms/kitchen` as `demo-apartment-1` | "Aparate", 9 chips, "Adaugă aparat" enabled | as expected | pass |
| E2 | Chip "Frigider" → Redenumește; chip "Congelator" → Șterge; Renunță each | rename dialog with "Frigider" prefilled; "Ștergi Congelator? … Șterge aparatul și 1 treabă"; both close | as expected | pass |
| E3 | Open "Adaugă aparat", then PATCH a kitchen chore's title as `demo-apartment-2` | the chores list shows the new title live; the dialog stays open | new title shown, dialog still open | pass |
| E4 | In that dialog pick a type (6 free) and save a 58-character name; view at 360 px | chip added; name cut with "…"; no horizontal scroll | chip added, text truncated by the scoped `text-overflow: ellipsis`, no horizontal scroll | pass |
| E5 | `/rooms/balcony` | "Niciun aparat în această cameră." and enabled Add | as expected | pass |
| E6 | `/` | summary "Mai ai 30 din 30 min · 0 min făcute", 4 rows, "Dacă mai ai timp (5)" opens 5 more rows | as expected | pass |
| E7 | "Gata" on the first row, then "Anulează" | POST `{"status":"done"}`, summary 25/30 and snackbar "<title>: gata"; DELETE `…--2026-12-18`, summary back to 30/30 | as expected | pass |
| E8 | ⋮ → "Amână…", then PATCH a planned chore's minutes as `demo-apartment-2`, then "Mâine" | the row shows 6 min while the dialog stays open; the postpone is recorded | row refreshed to 6 min, dialog still open, completion `postponed` recorded | pass |
| E9 | Console during E1–E8 and at 360 px | no warnings or errors | 0 warnings, 0 errors; no horizontal scroll on Today | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Pass: continue with task-gitops.
