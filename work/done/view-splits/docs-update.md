---
task: view-splits
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/77
---

# Documentation update: view-splits

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | none: a refactor with no visible change, no new command or configuration | `scope.md` |
| `docs/ARCHITECTURE.md` | components: `RoomAppliances.vue`, `TodayPlanList.vue`; views: `RoomView.vue` (169 lines) and `TodayView.vue` (175 lines) delegate to them; decision D230 (presentational multi-root children, dialogs stay in the views) | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | item 78 `view-splits` done with PR #77 (stage 10 range 34–78); follow-ups `room-view-split` and `today-header-component` removed (done by this item); `member-preferences-form` updated to 283 lines | `scope.md`, `critique.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-realtime-other-pages-1 and TD-freshness-elsewhere-1 resolved by view-splits; TD-member-settings-ui-F1 size updated to 283 lines; no new debt | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | none: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/view-splits/` in the same commit.
