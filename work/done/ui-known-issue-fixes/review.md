---
task: ui-known-issue-fixes
artifact: review
round: 1
plan_version: 1
reviewed_commit: 7145d5b    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: ui-known-issue-fixes, round 1

## Reviewed

- `git diff main...7145d5b`: 17 files, +525 / -19 lines (12 code and test files; 8 production files, about 70 changed production lines)
- build: built; test: API 263 passed, 0 failed; web 513 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `4fbae0c` | 1. One-day away period | conforms; T2–T3 moved here from Step 2 (justified: they test R1, R2); one Date still goes through `tooLong`, `ended`, `tooFar` via `endsOf` |
| 2 | `6dc5918` | 2. Hint | conforms; texts as planned in both locales |
| 3 | `5b3f085` | 3. Nested Rooms routes | conforms; names, paths, lazy components kept; `authGuard` reads the merged `to.meta` (VUE-4); `RoomView.spec.js` mounts the real `routes` |
| 4 | `e0325ed` | 4. Dialog event | conforms; `close()` then `emit("deleted")`, only on success (404 included); Cancel and catch emit nothing (R6) |
| 5 | `e87de50` | 5. Row focus handle | conforms; ref renamed `actionsMenu` (justified, avoids clash with the slot's `menu`) |
| 6 | `c43ceff` | 6. Focus after delete | conforms to the plan snippet; see F1 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/components/RoomChores.vue:26` | The critique's suggestion (a short comment that `deletedIndex` is taken when the dialog opens, so a concurrent list change may shift the target by one row) is in `dev-log.md` only, not in the code | JS-5 | Optional: one-line comment on `deletedIndex` |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: none (F1 is a nit, left to the developer's discretion)

## Decision

Approved: continue with task-testing. The focus timing against Vuetify's focus trap is not provable in jsdom; task-testing checks it by keyboard in a real browser (dev-log, Notes for testing).
