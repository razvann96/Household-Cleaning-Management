---
task: chores-crud-ui
artifact: review
round: 1
plan_version: 1
reviewed_commit: 81cd40d    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: chores-crud-ui, round 1

## Reviewed

- `git diff main...81cd40d`: 18 files, +1238 / -21 lines (13 code, test and locale files; 5 task files)
- build: built (the existing chunk-size warning only); test: API 0 failed, web 123 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `6ae3c76` | 1. Helper `choreForm.js` | conforms; `inRange` refuses `""`, `"  "`, fractions and out-of-range text; once → once gives no `recurrence` change (both `everyDays` undefined); S1, S2 and `apiFieldErrors` justified in the dev log |
| 2 | `6212493` | 2. Stores | conforms; `dueOrder` matches `byNextDueAt` (D28); `useRoomsStore()` is called only inside `create`, so the import cycle is safe; S3 (replace in place, then stable sort) tested |
| 3 | `04ffe39` | 6. Locales (moved earlier) | conforms; same keys in `ro` and `en` (VUE-5); the reordering keeps each commit green (GIT-3); the extra key `form.repeat` is used |
| 4 | `e8d0559` | 3. `ChoreRow.vue` | conforms; Edit is 44 px with a label that starts with the visible text; T10 replaces the old test because R8 changes its requirement (TEST-7, planned) |
| 5 | `b1fc175` | 4. `ChoreFormDialog.vue` | conforms; order pending guard → checks → empty edit closes → request; stores change only after a success (R7); 183 lines (VUE-1) |
| 6 | `ecb0e7f` | 5. `RoomChores.vue` and `RoomView.vue` | conforms; `RoomView.vue` 195 lines (R9); T4–T9b cover R1–R7 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| — | — | — | No findings | — | — |

Checked without a finding: no `v-html` or direct `fetch` (VUE-3, VUE-8); every new text is in both locales; API developer text is never shown (T9b); the shared pool is a `null` item, with no sentinel; the size (~420 production lines, 9 files) is over the ~300 budget, but the dev log records it and the user accepted it on 2026-12-07; the departed-member assignee case is a recorded plan risk that cannot happen before `household-invites`.

## Previous findings

— (round 1)

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no new placeholders; TD-rooms-chores-views-3 partly and TD-appliance-delete-ui-F1 fully resolved, as `tech-debt.md` records)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing.
