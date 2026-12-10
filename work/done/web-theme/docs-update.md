---
task: web-theme
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/49
---

# Documentation update: web-theme

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | new feature row "Theme and list rows"; All chores room shown as a chip link; PWA manifest colours `#2A6762` / `#F8FAF9`; manual check 28 (theme, both schemes); checks 26 and 27 put back in order | `scope.md`, `dev-log.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | new module `web/src/theme.js`; `vuetify.js`, `vite.config.js`, `icons.js` (`META_ICONS`) and `components/` rows updated; decisions D173 (one palette module), D174 (follow the device), D175 (card rows, room chip in the link) | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | web-theme added as item 49, done with PR #49 (`deploy` now 50); follow-up `web-theme` removed; follow-ups `theme-switcher` and `room-freshness-tiles` added | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | no change: no open items, none accepted in review | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | no change: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/web-theme/` in the same commit.
