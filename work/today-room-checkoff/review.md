---
task: today-room-checkoff
artifact: review
round: 1
plan_version: 2
reviewed_commit: 0b70052    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: today-room-checkoff, round 1

## Reviewed

- `git diff main...0b70052`: 14 files, +1214 / -8 lines
- build: built (Vite's chunk size warning only); test: web 173 passed, 0 failed; API 0 failed; lint: no problems (API ESLint; web oxlint, ESLint, Prettier)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `f7ccd2b` | 1. Pure helpers | conforms; `roomNotice` reads `skipped` as already recorded (D79), pinned by T5 |
| 2 | `f045c4f` | 2. Plan store | conforms; `undo` unchanged in behavior; `undoAll` sequential, one refresh, one rejection |
| 3 | `202ae4f` | 3. Dialog | conforms; see F1, F2 |
| 4 | `8927f28` | 5. Texts | conforms; committed before step 4, justified in `dev-log.md` |
| 5 | `3f8f660` | 4. Today | conforms; `undoable` hides Undo for an all-already-recorded answer |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/components/RoomCheckoffDialog.vue` (222 lines), `web/src/views/TodayView.vue` (212 lines) | Both files are over "about 200" lines; the increment is 372 production lines against the ~300 budget (accepted by the user on 2026-12-07, `dev-log.md`) | VUE-1 | Accepted as debt: split the chore row (checkbox, due chip, toggle) into a `RoomCheckoffRow` component, and Today's snackbar into its own component, when either file grows again |
| F2 | nit | `web/src/components/RoomCheckoffDialog.vue:25` | `DUE_COLORS` is a copy of `ChoreRow.vue`'s constant; two copies can drift | JS-4 | Accepted as debt: move it to a shared module (for example `web/src/due.js`) used by both |
| F3 | nit | `work/today-room-checkoff/dev-log.md` (Commands) | One full web run during development had an unidentified failing test; not reproduced in this review's run | TEST-7 | No code change; task-testing runs the web suite once more and records the failing test if it recurs |

Checked without findings: the POST and DELETE paths use IDs from the stores and the API only; a failed save keeps the ticks and shows only translated text (VUE-5); `parseMinutes` matches the API's integer 0–600 rule (VUE-7); `minutes` is sent only with a Done chore; the chores load runs on opening only, so existing Today tests are unchanged (TEST-7); every new key exists in both languages; tests T1–T12 cover R1–R11, each test asserts the requirement it names.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F1, F2, F3

## Decision

approved: continue with task-testing. The manual 360 px check of the 44 px checkbox and the wrapping toggle stays with task-testing (`dev-log.md`, Notes for testing).
