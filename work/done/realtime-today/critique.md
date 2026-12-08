---
task: realtime-today
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: realtime-today, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R3 by T1–T4; R4 by T5 and the build check; R5–R7 by T6–T8; R8–R9 by T7, T9, T10 |
| One logical increment; existing behavior keeps working | pass | `firestore-rules.test.js` stays valid; `emulatorUrl` unchanged; `refresh()` only gains an export |
| Within the increment budget (files, lines, dependencies) | pass | ~130–150 lines in 9 production files; dev deps only |
| Testable: essential tests mapped to requirements, commands given | pass | T8 now also asserts a single `watchHousehold` call after a same-`day` refetch |
| Concise: under about 200 lines, snippets only for critical parts | pass | 196 lines |
| Follows `docs/standards/` (rule IDs) | pass | SEC-11/SEC-12, JS-8, TEST-4, TEST-7, VUE-1 |
| Consistent with `docs/ARCHITECTURE.md` | pass | supersedes D6, D24, D47; D80–D82 and D102 kept |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | rules unchanged and correct; multi-source `watch` compares each source with `hasChanged`, so `refresh()`/`drop()` with the same `day` keep the listeners |
| Risks identified | pass | |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none; round 1 C1 resolved (Step 4 array of getter sources, T8 assertion) | — |

## Suggestions

- `App.spec.js` mocks `@/firebase.js` with only `getAppAuth` (line 28) and calls `vi.resetAllMocks()`; if a test reaches a loaded Today, mock `@/householdListener.js` there too (Step 9 already says to check).
- task-doc-updates should mark D6, D24 and D47 as superseded and update the `firestore.rules` and `firebase.js` rows of `docs/ARCHITECTURE.md`.

## Decision

approved: development can start.
