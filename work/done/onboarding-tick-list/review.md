---
task: onboarding-tick-list
artifact: review
round: 2
plan_version: 2
reviewed_commit: a9c36b0
verdict: approved
---

# Code review: onboarding-tick-list, round 2

## Reviewed

- `git diff main...a9c36b0`: 14 files, +991 / -3 lines (production code unchanged in size since round 1, plus the 4-line fix)
- build: success; test: 563 passed, 0 failed (web only; no API change); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `623efa8` | 1. The helper | conforms (round 1) |
| 2 | `77f6df0` | 2. The component, 4. Strings | conforms (round 1) |
| 3 | `40d4f95` | 3. OnboardingView | conforms after F1 |
| 4 | `64005bc` | F1 | `choose()` resets `tick` only for a different template; the new test unticks `bedroom-2`, clicks the same card, and checks the count and the posted `exclude` |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | major | `web/src/views/OnboardingView.vue:57` | Fixed in `64005bc`. | R3, R6, R7 | none |
| F2 | nit | `web/src/components/OnboardingTickList.vue:5` | `excludeOf` runs twice per change; harmless on trees of about 100 nodes. | JS-4 | none required |

## Previous findings

- F1: fixed. The guard `id !== selected.value` keeps the panel's state when its card is clicked again, and the new test pins it.
- F2: unchanged, accepted.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F2 (nit, no entry needed)

## Decision

approved: continue with task-testing. The browser check of the real `classic` treeview values (see the notes for testing in `dev-log.md`) belongs to that phase.
