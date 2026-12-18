---
task: view-splits
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: view-splits, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1: Steps 1–2; R2: Steps 3–4; R3: dialogs stay in both views, existing specs unedited (T1–T3, `git diff --stat` check); R4: Step 5 |
| One logical increment; existing behavior keeps working | pass | Move-only refactor; multi-root children keep the DOM; `empty` rewrite is equivalent to the old `chores`/`later` computeds |
| Within the increment budget (files, lines, dependencies) | pass | Own estimate: about 85 + 65 new, about 60 + 40 removed, about 15 added: about 265 lines in 4 files; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | Both view specs mount the full tree; `wc -l` and grep checks for R1/R2 |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 190 lines; snippets only for the bindings that change |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (size, `<script setup>`, `src/components/`), VUE-2 (`TodayPlanList` reads the plan store, as `RoomChores` reads the chores store), VUE-5 (texts unchanged) |
| Consistent with `docs/ARCHITECTURE.md` | pass | RoomView dialogs stay under `v-if="room"` outside the branches; Today's `PostponeDialog`, `RoomCheckoffDialog`, `TodayNotice` stay always mounted |
| No over-engineering | pass | Two presentational components, no new options or layers; no new tests |
| Placeholders recorded, with what removes them | pass | None needed; removes the `TODO(TD-realtime-other-pages-1)` and resolves TD-freshness-elsewhere-1 |
| Snippets correct and secure | pass | `emit('record', chore, action)` matches `onAction(chore, action)`; `@done` → `onRecord(chore, 'done')`; `@rename="openForm"` passes the appliance; declared emits avoid listener fallthrough on multi-root; `plan.isPending` exists (`stores/plan.js:68`); scoped `.appliance-chip` CSS still reaches the `v-chip` root rendered in the child's template |
| Risks identified | pass | Wrapper element, dialogs unmounting, `freeTypes` while the form is open |

## Required changes

None.

## Suggestions

- The `TodayView.vue` line references are wrong (the file has 213 lines): the loaded plan block is lines 156–196 (Step 3's content is 157–195), and the `PostponeDialog` R6 comment is line 198, not 376–416 / 377–415 / 418. Use the block as described, not the numbers.
- `docs/ROADMAP.md` has the rows `room-view-split` and `today-header-component` for this work; task-doc-updates can mark them done (or superseded) instead of adding a new row.

## Decision

Approved: development can start.
