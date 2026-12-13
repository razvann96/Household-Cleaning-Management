---
task: no-inline-styles
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/65
---

# Documentation update: no-inline-styles

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Test: the web lint rejects static inline styles; shared rules go in `web/src/styles/utilities.css` (`.plain-list`) | `scope.md`, `plan.md` |
| `docs/ARCHITECTURE.md` | Web modules: `web/src/styles/utilities.css` added, `web/src/main.js` imports it; decision D213 (global unlayered utility stylesheet, `vue/no-static-inline-styles`) | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | item 66 `no-inline-styles` added as done with PR #65 (`roadmap_item: new`); its follow-up row removed; stage 10 range 34–66; no new follow-ups | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | no change: no open items, none accepted in review | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | no change: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/no-inline-styles/` in the same commit.
