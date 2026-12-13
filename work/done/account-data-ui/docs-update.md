---
task: account-data-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/63
---

# Documentation update: account-data-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Settings row: the "Your data" section (download, delete dialog, popup, local sign-out); sign-in row: the account-deleted notice; History row: "Former member"; export and delete API rows: "no UI yet" replaced; quick tour step 9; manual check 33 | `scope.md`, `plan.md`, `dev-log.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | new `web/src/accountExport.js` row; `stores/auth.js` (`deleteAccount`, `accountDeleted`, `POPUP_ERRORS`), `push.js` (`unsubscribeThisDevice`), `http.js` (`getFile`), components (`AccountDataSettings.vue`, `HistoryRow` former member); sign-in flow sentence; decisions D208 (popup before every delete), D209 (Blob download, iOS share sheet), D210 (local sign-out, `accountDeleted`, local push unsubscribe) | `plan.md`, `scope.md`, `dev-log.md` |
| `docs/ROADMAP.md` | item 64 `account-data-ui` added as done with PR 63 (`roadmap_item: new`); its follow-up row removed; stage 10 range now 34–64. No new follow-ups | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-account-delete-api-1 resolved; added TD-account-data-ui-F1, -F2, -F4 (review findings accepted as debt) | `review.md`, `tech-debt.md` |
| `docs/KNOWN_ISSUES.md` | added KI-account-data-ui-1 (closed-popup delay), KI-account-data-ui-2 (iOS share sheet not checked on a device) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/account-data-ui/` in the same commit.
