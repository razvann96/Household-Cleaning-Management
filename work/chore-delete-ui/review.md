---
task: chore-delete-ui
artifact: review
round: 1
plan_version: 1
reviewed_commit: 43993d5    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: chore-delete-ui, round 1

## Reviewed

- `git diff main...43993d5`: 13 files, +647 / -21 lines; production code: 6 files, about 180 changed lines (budget: fits)
- build: built, only the existing chunk-size warning; test: API 143 passed, 0 failed; web 129 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `0092f02` | 1. Store: `remove(id)` | conforms: the plan's snippet; room read before the request, count lowered only for a known chore; T1, T2 cover 204, 404 and 500 |
| 2 | `2b034b2` | 2. `ChoreDeleteDialog.vue`, delete texts of 5 | conforms: same structure as `ApplianceDeleteDialog` (pending guard, `after-enter` focus, error cleared on open); 85 lines instead of about 70, justified (Prettier) |
| 3 | `7f24406` | 3. `ChoreRow.vue`, 4. `RoomChores.vue`, rest of 5, 6. Tests | conforms: 44 × 44 activator with a labelled `aria-label` and `aria-hidden` glyph (VUE-5, VUE-6); dialog mounted outside the list's `v-if`; `editLabel` removed with its last user; edit tests changed only to open the menu (TEST-7, as the plan says); see F1 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/views/__tests__/RoomView.spec.js:420` | No blank line between the last edit test and the new menu test; every other test in the file is separated by one | — | Add the blank line when the file is next touched |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: none; F1 is cosmetic and needs no debt row

## Decision

Approved: continue with task-testing. Every plan step has an increment, the commit grouping is justified, and R1–R6 have tests. The focus after a confirmed delete (dev-log notes for testing) is left to the manual check.
