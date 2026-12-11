---
task: history-photo-actions
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/53
---

# Documentation update: history-photo-actions

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | History page: the row's ⋮ with Add photo, Replace and Remove, the confirmation, the page snackbar ("read-only, no photo actions yet" removed); usage step 7; manual check 29 extended with Replace and Remove | `scope.md`, `plan.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `photos.js` `removePhoto`, `canHavePhoto`; history store `setPhoto`; `HistoryView.vue` page snackbar; new `HistoryPhotoMenu.vue`, `HistoryRow.vue` shows it, `HistoryPhoto.vue` `TODO` gone; History flow; decision D188 (⋮ menu with a page snackbar, a DELETE 404 counts as removed) | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | item 53 `history-photo-actions` added as done with PR #53 (`roadmap_item: new`), `deploy` renumbered 54 (stage 10 now items 34–54); the follow-up row removed; no new follow-ups | `scope.md`, `plan.md` |
| `docs/TECH_DEBT.md` | TD-completion-photo-ui-1 resolved; nothing added (review F1 an optional nit, not accepted as debt) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | no change: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/history-photo-actions/` in the same commit.
