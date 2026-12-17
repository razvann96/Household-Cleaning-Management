---
task: freshness-elsewhere
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/73
---

# Documentation update: freshness-elsewhere

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | plan route: the `freshness` field (also on the away plan); Today page: the home line; Room page: the room's score under Rename and Delete; usage step 4; manual check 37 | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | new `api/src/freshness.js` row; `todayPlan.js`, `web/src/freshness.js`, views and components rows (`FreshnessLine.vue`); Today flow; decision D224 (home score also in the API for the today plan, amends D223) | `plan.md`, `review.md` (round 1 note) |
| `docs/ROADMAP.md` | item 74 freshness-elsewhere done with PR 73 (`roadmap_item: new`); follow-up row removed; freshness-decay kept | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | added TD-freshness-elsewhere-1 (open); TD-realtime-today-F2's stale 190-line note corrected to point at it | `tech-debt.md`, `review.md` (round 1 note) |
| `docs/KNOWN_ISSUES.md` | none (no known issues to record) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/freshness-elsewhere/` in the same commit.
