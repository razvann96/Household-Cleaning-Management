---
task: history-filters-ui
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: history-filters-ui, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R10 mapped to Steps 1–5 and T1–T8, unchanged since v1 |
| One logical increment; existing behavior keeps working | pass | unfiltered `pagePath` output equals today's two literals; existing tests kept (T9) |
| Within the increment budget (files, lines, dependencies) | pass | own estimate unchanged: ~170–200 production lines in 8 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T4 now names the filter-aware `pageRequests()` variant |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~200 lines |
| Follows `docs/standards/` (rule IDs) | pass | VUE-2 (comment on the members store added), VUE-5, VUE-6, SEC-9 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D116, D119, D61 |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | none; TD-history-infinite-scroll-1 removed |
| Snippets correct and secure | pass | `load(wanted = null)` no longer shadows `next`; `loadMore()` reads the stored filter and `next.value` |
| Risks identified | pass | |

Previous required changes: C1 resolved (Step 1 and Interfaces use `wanted`; `applyFilter(wanted)` likewise). Re-checked against `web/src/stores/history.js` (`next` ref, `generation`, both path literals) and `HistoryView.vue` (`onMounted(load)`, Retry, TODO line).

## Required changes

None.

## Suggestions

- Step 1: set `filter.value = wanted` at the top of `load()`, before the `householdId` check, so the stored filter matches the URL even when the load fails early.

## Decision

approved: development can start.
