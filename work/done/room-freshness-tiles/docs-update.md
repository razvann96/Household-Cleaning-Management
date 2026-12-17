---
task: room-freshness-tiles
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/72
---

# Documentation update: room-freshness-tiles

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Rooms page row: card score line, level, tint, "No scheduled chores", "Whole home" sheet, loading and error behaviour, task slug added; usage step 4; manual check 36 (freshness on the seeded household, palettes, blocked chores request) | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | new `freshness.js` row; `.fresh-*` classes in the `utilities.css` row; `freshness` computed in `RoomsView.vue`; `HomeFreshness.vue` in the components row; decision D223 (browser-side, importance-weighted due-state score) | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | item 73 added as done with PR #72 (stage 10 range 34–73); follow-up `room-freshness-tiles` removed, `freshness-decay` and `freshness-elsewhere` added | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | no change: no items in `tech-debt.md`, no findings in `review.md` | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-room-freshness-tiles-1 (untinted subtitle 4.30:1 in light), -2 (possibly flaky `health-ready.test.js`), -3 (dark Needs attention tint reads grey) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/room-freshness-tiles/` in the same commit.
