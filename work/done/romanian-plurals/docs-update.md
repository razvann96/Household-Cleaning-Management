---
task: romanian-plurals
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/66
---

# Documentation update: romanian-plurals

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Language switcher feature: Romanian counts follow CLDR ("20 de aparate", "101 aparate"); manual check 10 names the "de" counts on the Rooms cards | `scope.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `web/src/i18n/` row: `pluralRules.ro` and the form-count convention; decision D214 | `plan.md`, `scope.md` (options) |
| `docs/ROADMAP.md` | item 67 `romanian-plurals` added as done with PR 66 (`roadmap_item: new`); its follow-up row removed; stage 10 now items 34–67 | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-rooms-chores-views-F2 and TD-ui-ux-polish-F3 resolved; nothing added | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | unchanged: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/romanian-plurals/` in the same commit.
