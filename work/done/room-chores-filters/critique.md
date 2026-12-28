---
task: room-chores-filters
artifact: critique
round: 1
plan_version: 1
verdict: approved
---

# Plan critique: room-chores-filters, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 to R8 map to steps 1 to 3 and tests T1 to T6; R8 via reused keys (`pages.chores.filter.*`, `history.filter.unknown` exist in en and ro) |
| One logical increment; existing behavior keeps working | pass | `hideRoom` defaults to false; All chores is untouched, T5 guards it |
| Within the increment budget (files, lines, dependencies) | pass | about 35 production lines, 2 production files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | 4 new tests, 1 to 2 requirements each; commands given |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 105 lines |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (about 155 lines), VUE-6, JS-8 |
| Consistent with `docs/ARCHITECTURE.md` | pass | URL-held filters as D217; no store or API change |
| No over-engineering | pass | reuses `choreFilters.js` and `ChoreFilters.vue`; no watcher, no new component |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | checked against `withFilters` (drops `room`, restored explicitly), `filterChores` (stale assignee gives an empty list), `byRoom`; `roomItems` is lazy, so it is not evaluated with `hide-room` |
| Risks identified | pass | `room` dropped by `withFilters`, `v-if` moved to `inRoom`, store load order |

## Required changes

None.

## Suggestions

- Step 3 puts the empty state in a `<template v-if>` and the list in `<ul v-else>`; keep the `<p>` and button in a wrapper only if the dev needs spacing, otherwise as planned.
- `pages.chores.filter.noMatch` ends with a period, while R6 quotes it without; the test should match the locale text, not the quoted string.

## Decision

Approved: development can start.
