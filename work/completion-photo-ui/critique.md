---
task: completion-photo-ui
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: completion-photo-ui, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R6, R10–R12 mapped to Steps 1–7 and T1–T11; R7, R8, R9 deferred to `history-photo-actions` with `TODO(TD-completion-photo-ui-1)`, as the scope's budget note allows |
| One logical increment; existing behavior keeps working | pass | snackbar move keeps `undo-snackbar` / `undo` test IDs and Undo behaviour (existing `TodayView.spec.js` tests); `request`'s JSON path unchanged (TEST-7) |
| Within the increment budget (files, lines, dependencies) | pass | 10 files, no dependency. Own estimate ~320–350 lines (moved snackbar ~50 counted once): over "about 300", accepted by the user on 2026-12-10 and recorded in Size |
| Testable: essential tests mapped to requirements, commands given | pass | jsdom gaps (`createImageBitmap`, canvas, blob URLs, `IntersectionObserver`) stubbed per test; manual EXIF/orientation checks listed |
| Concise: under about 200 lines, snippets only for critical parts | pass | 223 lines, slightly over; snippets only for `read`, `request`/`getBlob`, `shrinkPhoto`, `onAddPhoto` |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1: `TodayView.vue` 238 → ~193; VUE-2/3/5/6, JS-8, TEST-7 respected |
| Consistent with `docs/ARCHITECTURE.md` | pass | bytes through the API (D144–D146); only `http.js` calls `fetch`; one locale folder per feature (`i18n/index.js` glob) |
| No over-engineering | pass | the stale-load counter, `uploadedAt` watch and inner-snackbar key each fix a named case |
| Placeholders recorded, with what removes them | pass | TD-completion-photo-ui-1 → `history-photo-actions` |
| Snippets correct and secure | pass | verified: `photoStore.read` only caller `households.js:816`; 413 → `errors.server` (`apiErrors.js` map); `household.currentId`; `completionRef` in `photos-api.test.js:48`; both specs mock `http.js` by spreading the original, so `getBlob` can be mocked; GET content type was validated on PUT (JPEG/PNG/WebP) |
| Risks identified | pass | metadata race window, HEIC, large bitmaps, lost Undo after Add photo, `cancel` event support |

## Required changes

None. C1 (round 1) is resolved: the snackbar moves into `TodayNotice.vue`, `TodayView.vue` falls under VUE-1, and the line overage is the user's recorded decision.

## Suggestions

- task-doc-updates: TD-today-room-checkoff-F1 then covers `RoomCheckoffDialog.vue` only; update its row instead of closing it.
- task-doc-updates: record the remaining two-read window of `photoStore.read` under KI-completion-photo-3, as the Risks say.
- Development: `TodayNotice.vue` should keep the moved comments (the 8 s timer remount, the `until` note) so the move stays verbatim.

## Decision

approved: development can start.
