---
task: completion-photo-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/52
---

# Documentation update: completion-photo-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Today: Add photo after Done, Partly done, Did it yesterday (shrink, JPEG re-encode, errors); History: thumbnail on view and full-size dialog, no History photo actions yet; photo API: GET sends the object's type, EXIF statement corrected, "no web UI yet" removed; manual check 29 | `plan.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `db/photos.js` `read` returns `{ bytes, contentType }`; GET uses the object's type; `http.js` `send`, Blob bodies, `getBlob`; new `photos.js` row; `TodayView.vue` (190 lines) and new `TodayNotice.vue`, `HistoryPhoto.vue`, `HistoryRow.vue`; web photo flow; decisions D184–D187 | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | item 52 `completion-photo-ui` added as done with PR #52 (`roadmap_item: new`), `deploy` renumbered 53; follow-up `completion-photo-ui` replaced by `history-photo-actions`; `today-header-component` marked optional (TodayView back under VUE-1) | `scope.md`, `plan.md` |
| `docs/TECH_DEBT.md` | added TD-completion-photo-ui-1; resolved TD-completion-photo-1, -F1, -F2 and TD-realtime-today-F2; TD-today-room-checkoff-F1 narrowed to `RoomCheckoffDialog.vue` (critique suggestion) | `tech-debt.md`, `critique.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-completion-photo-3 narrowed: other clients' EXIF and the two-read window remain (critique suggestion); KI-completion-photo-1 seen again; no new issues | `test-report.md`, `plan.md` (Risks) |

## Proposed standards changes

- None

The task files move to `work/done/completion-photo-ui/` in the same commit.
