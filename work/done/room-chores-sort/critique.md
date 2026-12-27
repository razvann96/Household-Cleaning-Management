---
task: room-chores-sort
artifact: critique
round: 1
plan_version: 1
verdict: approved
---

# Plan critique: room-chores-sort, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R6 map to T2–T5; R3 and R5 also to T1 |
| One logical increment; existing behavior keeps working | pass | `parseSort` and the builder keep their defaults, so `/chores` is unchanged (T6) |
| Within the increment budget (files, lines, dependencies) | pass | 3 production files, about 35 lines, no dependency (my estimate agrees) |
| Testable: essential tests mapped to requirements, commands given | pass | four new tests plus T1; commands listed |
| Concise: under about 200 lines, snippets only for critical parts | pass | 110 lines |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1: `RoomChores.vue` is 106 lines, about 130 after; JS-8: the builder still emits new arrays |
| Consistent with `docs/ARCHITECTURE.md` | pass | URL query as the only copy (D119), same pattern as `ChoresView` |
| No over-engineering | pass | one optional parameter, one prop; no watcher, no new text |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | checked below |
| Risks identified | pass | tie order and `router.replace` params covered |

Checked against the code: `parseSort` and `SORT_KEYS` are as described; `free` in the builder is the only place that lists keys; `ChoresView` uses `locale` from `useI18n()`; `RoomChores` is used only by `RoomView`, whose tests already mount a real router (`/rooms/a`), so `useRoute` works in the existing tests. `router.replace({ query })` without a path or name keeps the current route's params.

## Required changes

None.

## Suggestions

- T2 says "a room with one chore-less state shows no builder"; read it as "a room without chores shows no builder and no sort row".
- Step 3 says to wrap the builder and `<ul>` in `<template v-if="shown.length">` and also to keep the `<p v-else>`; make sure the `v-else` follows that `<template>` directly.
- In the `exclude` case, a URL such as `?sort=room` falls back to the default, and the builder then shows "1. Due ↑". That is what R5 asks for; no change.

## Decision

approved: development can start.
