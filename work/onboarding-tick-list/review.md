---
task: onboarding-tick-list
artifact: review
round: 1
plan_version: 2
reviewed_commit: 6326e3e
verdict: changes-requested
---

# Code review: onboarding-tick-list, round 1

## Reviewed

- `git diff main...6326e3e`: 13 files, +918 / -3 lines (production code: about 245 lines in 4 files plus 2 locale files)
- build: success; test: 562 passed, 0 failed (web only; no API change); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `623efa8` | 1. The helper | conforms; IDs match `build.js`; `excludeOf` handles the classic partial parent |
| 2 | `77f6df0` | 2. The component, 4. Strings | conforms; strings moved here with the component (justified); load counter and key sets match in RO and EN |
| 3 | `40d4f95` | 3. OnboardingView | see F1 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | major | `web/src/views/OnboardingView.vue:59` | `choose()` resets `tick` to `{ exclude: null, rooms: null }`, but the panel is remounted only when the template ID changes (`:key="selected"`). Clicking the already selected template card (a button, also reachable with Enter or Space) clears `tick` while the panel keeps its unticked items and emits nothing again. Result: the tree shows items unticked, but Create posts the whole template (no `exclude`), and if all rooms were unticked, Create is enabled again instead of disabled. The user gets a household that differs from what the panel shows. | R3, R6, R7 | Do not reset `tick` in `choose()` (a remount already emits `{ exclude: null, rooms: null }` from the new panel's immediate watch), or reset it only when `id !== selected.value`. Add a test: untick an item, click the same template card, Create still sends the `exclude`. |
| F2 | nit | `web/src/components/OnboardingTickList.vue:5` | `watch([state, selected])` runs `excludeOf` twice per change (once in the watch, once in `kept`). Harmless on trees of about 100 nodes. | JS-4 | none required |

## Previous findings

Round 1: none.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F2 (nit, no entry needed)

## Decision

changes-requested: F1 goes back to task-development, then to task-code-review again.
