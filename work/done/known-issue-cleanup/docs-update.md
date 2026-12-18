---
task: known-issue-cleanup
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/76
---

# Documentation update: known-issue-cleanup

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Rooms card and Room page chip: long names end in "…" with the full name as hover title; chore delete: focus back on the opener's ⋮ after Cancel, Escape or an outside click; Away: Save and Clear hide an earlier "Saved." or failure; Onboarding: empty catalog message and invite hint (KI reference removed); PWA: the worker skips `/__/`, the update snackbar has Later (no longer "stays until a reload"); task added to the five rows | `scope.md`, `dev-log.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `vite.config.js` denylist adds `/__/`; `UpdateSnackbar.vue` Later; `RoomChores` focus watcher; `OnboardingView.vue` empty state; new decision D229 (focus to the opener's ⋮ after a cancelled delete) | `plan.md` (Steps 4–7), `dev-log.md` |
| `docs/ROADMAP.md` | item 77 `known-issue-cleanup` added as done with PR 76 (`roadmap_item: new`); follow-up `pwa-standalone-sign-in` no longer asks for the denylist; `room-view-split` updated to 220 lines | `scope.md`, `pr.md`, `review.md` |
| `docs/TECH_DEBT.md` | TD-ui-ux-polish-F1, TD-pwa-install-F1, TD-pwa-install-F2 resolved; TD-realtime-other-pages-1 notes 220 lines; no new items (`tech-debt.md` and `review.md` have none) | `tech-debt.md`, `review.md`, `pr.md` |
| `docs/KNOWN_ISSUES.md` | closed KI-ui-ux-polish-1, KI-appliances-crud-ui-1, KI-vacation-mode-ui-1, KI-ui-known-issue-fixes-1, KI-pwa-install-3, KI-onboarding-ui-1; KI-ui-ux-polish-2 closed by commit `8813731`; none new (test report: none to record) | `scope.md`, `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/known-issue-cleanup/` in the same commit.
