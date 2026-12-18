---
task: known-issue-cleanup
artifact: review
round: 1
plan_version: 1
reviewed_commit: 9d0404f    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: known-issue-cleanup, round 1

## Reviewed

- `git diff main...9d0404f`: 21 files, +597 / -12 lines (code and tests: 16 files, +197 / -12; production code: 11 files, +58 / -9)
- build: built, `dist/sw.js` has `denylist:[/^\/api\//,/^\/__\//]` (M1); test: 782 passed (API 263, web 519 in 62 files), 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `f2bae62` | 1. Room card name | conforms; test ID `room-card-name` instead of `room-name` is justified (`RoomFormDialog.vue` already uses `room-name`) |
| 2 | `8204b7d` | 2. Appliance chip name | conforms; `title` on the chip, `max-width: 100%`, `:deep(.v-chip__content) { min-width: 0 }`; M2 passed without the `overflow: hidden` fallback |
| 3 | `9a6d650` | 3. Away section reset | conforms; resets after the `pending` guard, before `checkRange`; `send()` unchanged, so Clear is unchanged |
| 4 | `64ffc30` | 4. Focus after a cancelled delete | conforms; on a confirmed delete the opener's row is gone after `nextTick`, so the watcher is a no-op and `focusAfterDelete` (R5) still decides; T4/T5 merged as the plan allows |
| 5 | `4b6a8e2` | 5. Update snackbar "Later" | conforms; 44 px (VUE-6), texts in both locales (VUE-5), comment now true |
| 6 | `3da03c0` | 6. Worker denylist | conforms; checked by M1 |
| 7 | `77a8460` | 7. Empty onboarding | conforms; reuses `BaseState type="empty"`; no cards or form in the branch |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| — | — | — | none | — | — |

Notes, not findings:

- `web/src/views/RoomView.vue` grows from 214 to 220 lines, past VUE-1's about 200; already recorded as TD-realtime-other-pages-1, as the plan and critique noted.
- jsdom cannot show the "…" or the real focus trap; the unit tests check the class, `title` and `document.activeElement`, and the dev log records M2 and M3 in headless Chromium. task-testing should repeat M3 by hand and look at the focus ring.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing.
