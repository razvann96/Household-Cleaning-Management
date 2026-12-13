---
task: chores-list-filters
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/68
---

# Documentation update: chores-list-filters

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | All chores feature row: the filters, their URL keys, stale values, Clear filters; Usage step 5 mentions the filters; manual check 35 (filters, URL, reload, Back, stale values, RO/EN, 360 px) | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Module row `web/src/choreFilters.js`; `ChoreFilters.vue` in the components row; All chores flow extended with the filters; decisions D217 (URL filters, client-side, `router.replace`) and D218 (options from the loaded chores, bar in the loaded branch) | `plan.md`, `scope.md` |
| `docs/ROADMAP.md` | Item 69 chores-list-filters added as done with PR 68 (`roadmap_item: new`), removed from Follow-ups; room-chores-sort notes the possible reuse of `ChoreFilters.vue`; stage 10 range 34–69 | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | No change: no placeholders, no finding accepted as debt (review F1 needs no change) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | No change: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/chores-list-filters/` in the same commit.
