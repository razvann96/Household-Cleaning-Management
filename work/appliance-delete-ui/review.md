---
task: appliance-delete-ui
artifact: review
round: 1
plan_version: 1
reviewed_commit: b409970    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: appliance-delete-ui, round 1

## Reviewed

- `git diff main...b409970`: 14 files, +723 / -4 lines (code and tests in `web/`: 9 files, +331 / -4; production about 175 lines in 7 files)
- build: built (existing chunk-size warning); test: web 109 passed, 0 failed; lint: no problems
- `npm --prefix api test` not run: no file under `api/` changed; the plan runs it before the push

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `45c5726` | 1. Chores store: `dropAppliance` | conforms; needs room ID and type, `appliance: null` never matches |
| 2 | `2cf989e` | 2. Rooms store: `removeAppliance` | conforms; nothing changes before `del` resolves, `map` safe if the room is gone; T1 |
| 3 | `ccab882` | 3. Locale keys | conforms; ro/en keys equal; the 20+ "de" form is the existing TD-rooms-chores-views-F2 |
| 4 | `10846a8` | 4. `ApplianceDeleteDialog.vue` | conforms; cascade fixed from the shown count, 409 path and `pending` guard as `RoomDeleteDialog`; unique test IDs |
| 5 | `503c209` | 5. `RoomView.vue` | conforms; T2–T5; dropped focus assertion allowed by the plan, left to task-testing; see F1, F2 |
| 6 | `c084c13` | 6. `ApplianceFormDialog.vue` (R7) | conforms; snapshot set in the open watch before the render; T6 failed before the fix |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/views/RoomView.vue` (204 lines) | The page is just past "about 200 lines"; the developer flagged it, a split is outside this plan | VUE-1 | Accepted as debt: split `RoomView` (for example the appliance chips and their menu into a component) in the next task that changes it |
| F2 | nit | `web/src/views/RoomView.vue:189` | The new comment line is 115 characters, longer than the code around it (Prettier does not wrap comments) | — | Optional: wrap it over two lines, as the comment above the dialogs |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F1

## Decision

Approved: no blocker or major finding. Every plan step has an increment, the one deviation (T3 focus) follows the plan's fallback, and R1–R7 have tests. Continue with task-testing, which checks Cancel's focus by hand.
