---
task: rooms-crud-ui
artifact: review
round: 2
plan_version: 1
reviewed_commit: 4e8253c    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: rooms-crud-ui, round 2

## Reviewed

- `git diff main...4e8253c`: 19 files, +1237 / -15 lines (web code, tests and translations 13 files +724 / -15; the rest task files); new since round 1: `bac5c3b`, `f5968f3`, `4e8253c`
- build: built (existing chunk-size warning only); test: 94 passed, 0 failed (18 files); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1–7 | `568b3d5` … `6a7619d` | plan steps 1–8 | reviewed in round 1, unchanged since |
| 8 | `bac5c3b` | F1 | conforms; `enableAutoUnmount(afterEach)` in both specs, `innerHTML` cleanup kept for the overlay container |
| 9 | `f5968f3` | F2 | conforms in behaviour: in create mode nothing autofocuses, Vuetify 4.3.6 `VDialog` focuses its content on `after-enter`, so the first Tab reaches the type select; see F3 for the comment |
| — | `4e8253c` | dev log | round 2 entries, size updated (379 lines) |

Every plan step has an increment; every deviation is justified in `dev-log.md`.

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F3 | nit | `web/src/components/RoomFormDialog.vue:118` | The comment says the dialog focuses its first field, the type; `VDialog.onAfterEnter` focuses the dialog content (`contentEl`), not the select (the dev log repeats the claim) | JS-5 | Optional: "Create: no autofocus, so Tab starts at the type, which is picked first." |

## Previous findings

| ID | Status | Notes |
| --- | --- | --- |
| F1 | fixed | `bac5c3b` |
| F2 | fixed | `f5968f3`; focus order still a manual check in task-testing |

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; none in the diff)
- Accepted as debt in this review: none (F3 is an optional nit)

## Decision

approved: continue with task-testing. Manual checks carried over: Cancel focus on opening the delete dialog, 360 px layout of both dialogs, no scrim or scroll lock left on `/rooms` after a delete; F2: the add room dialog opens with no field focused and Tab reaches the type first, the rename dialog focuses the name.
