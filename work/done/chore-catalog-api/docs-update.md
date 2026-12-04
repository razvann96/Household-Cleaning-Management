---
task: chore-catalog-api
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/5
---

# Documentation update: chore-catalog-api

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | three feature rows (catalog routes, `seed:catalog`, catalog locale files); seed step in Run; manual catalog checks | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | API modules `catalog/` and `db/catalog.js`, router `catalog.js`; catalog entities in the data model; D25–D27 | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | item 5 marked done with the pull request; no new follow-ups | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | unchanged: no debt, no placeholders; TD-api-foundation-F1 stays open (the 404 is sent by the route, not thrown) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-chore-catalog-api-1 (template summaries in ID order) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/<slug>/` in the same commit.
