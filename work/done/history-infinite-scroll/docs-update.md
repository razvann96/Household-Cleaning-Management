---
task: history-infinite-scroll
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/34
---

# Documentation update: history-infinite-scroll

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: the History page, the completion history API (list and single GET), `firestore.indexes.json`; the "History is a placeholder" text removed; manual checks: web check 22 and a History curl block | `scope.md`, `plan.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | API modules: `validation/history.js`, `listCompletions` and `getCompletion`, the two GET routes; Firebase configuration: `firestore.indexes.json`; web: `HistoryView`, `history.js` store, `HistoryRow`, the router; History main flow; decisions D115 (cursor), D116 (one filter, indexes), D117 (`VInfiniteScroll`) | `scope.md`, `plan.md`, `review.md` |
| `docs/ROADMAP.md` | Item 34 `history-infinite-scroll` done with PR 34; `deploy` moved after `e2e-smoke` and items 34–46 renumbered; follow-up `history-filters-ui` | `scope.md` (Follow-ups), `plan.md` (Split) |
| `docs/TECH_DEBT.md` | Added TD-history-infinite-scroll-1; resolved TD-web-layout-shell-1 and TD-completions-api-F1 | `tech-debt.md` |
| `docs/KNOWN_ISSUES.md` | Added KI-history-infinite-scroll-1 (the `seed-demo.test.js` hang under load) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/history-infinite-scroll/` in the same commit.
