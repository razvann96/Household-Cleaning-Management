---
task: completion-photo-ui
artifact: pr
branch: completion-photo-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/52
---

# feat(web): add and show completion photos

## Summary

A member can add a photo to a chore they just recorded on Today (Done, Partly done, Did it yesterday), and History shows a thumbnail of each completion's photo, opened full size in a dialog. The browser scales the photo to at most 1600 px and re-encodes it as JPEG, which drops EXIF data such as GPS, before uploading it through the API. The API's photo GET now labels the bytes with the stored object's own content type.

## Changes

- API: `api/src/db/photos.js` `read` returns the bytes and the object's content type; `api/src/routes/households.js` GET sends that type (TD-completion-photo-F1) and the import order is fixed (TD-completion-photo-F2).
- API client: `web/src/api/http.js` shares one `send` (token, network and error handling); `request` sends a `Blob` raw with its type; new `getBlob` for photo bytes.
- Photos: new `web/src/photos.js` with `fitWithin`, `shrinkPhoto` (Canvas API, JPEG 0.8, max 1600 px), `pickImage` (`accept="image/*"`), `uploadPhoto`, `loadPhoto`, `photoFailure`.
- Today: the snackbar moves from `TodayView.vue` (238 → 190 lines) into the new `web/src/components/TodayNotice.vue`, which adds Add photo next to Undo after Done, Partly done and Did it yesterday, not after Skip, Postpone or a room check-off.
- History: new `web/src/components/HistoryPhoto.vue`: a 56 px thumbnail loaded through the API when the row comes into view, a full-size dialog with Close, and blob URLs revoked on replace and unmount; `HistoryRow.vue` shows it when the completion has a photo.
- Texts: `web/src/i18n/locales/photo/ro.json` and `en.json`.
- No new dependency. Production size about 414 changed lines in 10 files, over the "about 300" budget; accepted by the user on 2026-12-10.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Results: API 235 passed, web 321 passed (44 files); build and lint clean.

Manual checks (emulators, seeded demo data, API and web dev server):

- Today: Done on a chore, then Add photo and pick a large photo with EXIF GPS: one `PUT .../photo` with `image/jpeg`, a success notice; the stored photo is at most 1600 px, upright, with no EXIF or GPS.
- Partly done, then pick a text file renamed `.jpg`: a read error, nothing sent. A forced 413: an upload error, no photo stored.
- Skip, Postpone and a room check-off: no Add photo; Undo still works.
- History at 360 px: thumbnails load only when their rows come into view; a tap opens the full photo with Close; leaving the page revokes the blob URLs.
- In English, the snackbar, dialog and errors are translated.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- TD-completion-photo-ui-1: History rows have no ⋮ menu to add, replace or remove a photo (R7, R8, R9 deferred by the user); removed by `history-photo-actions`.

## Follow-ups

- history-photo-actions: a ⋮ menu on History rows with Add photo, Replace and Remove (with confirmation).
