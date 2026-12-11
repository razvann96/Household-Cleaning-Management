---
task: history-photo-actions
artifact: pr
branch: history-photo-actions
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/53
---

# feat(history-photo-actions): add, replace and remove a photo from History

## Summary

A member can now add, replace or remove the photo of a completion from its History row, not only right after recording it on Today. Outcomes appear in one snackbar on the History page. This closes TD-completion-photo-ui-1. There is no API change: the existing `PUT`, `GET` and `DELETE .../photo` endpoints are reused.

## Changes

- `web/src/photos.js`: `removePhoto` (`DELETE .../photo`) and `canHavePhoto`. A row gets a menu when its completion is done or partly done, or already has a photo.
- `web/src/stores/history.js`: `setPhoto(completionId, photo)` replaces a completion's `photo` immutably, so the row's thumbnail reloads or goes away.
- `web/src/components/HistoryPhotoMenu.vue` (new): a 44 px ⋮ menu with Add photo, or with Replace and Remove. Remove opens a confirmation dialog with Cancel focused. The pick and upload reuse `pickImage` and `uploadPhoto`. A `DELETE` that answers 404 counts as removed, because the photo is already gone.
- `web/src/components/HistoryRow.vue`: shows the menu when `canHavePhoto` is true and passes on its `message` event.
- `web/src/views/HistoryView.vue`: one page snackbar for successes and errors, each error with its translated reason.
- `web/src/components/HistoryPhoto.vue`: removes the `TODO(TD-completion-photo-ui-1)` marker. The full-size dialog stays a viewer with Close.
- `web/src/i18n/locales/photo/{en,ro}.json`: 7 new keys in Romanian and English.
- `web/src/views/__tests__/HistoryView.spec.js`: tests T1–T7.

Size: 213 changed lines of production code in 8 files, with no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (from `test-report.md`):

- Start the emulators, the API and the web app, sign in, record a few chores on Today (Done, Partly, Skip), then open `/history`.
- Done and partly done rows, and any row with a photo, have a 44 px ⋮. A skipped or postponed row without a photo has none.
- ⋮ → Add photo opens the picker, uploads, shows the thumbnail and "Poza a fost adăugată."
- ⋮ → Replace loads the new photo and revokes the old blob URL.
- ⋮ → Remove → Cancel sends nothing. Confirming sends one `DELETE`, removes the thumbnail and shows "Poza a fost ștearsă."
- A failed `PUT` or `DELETE` shows a translated error, and the row stays as it was. A damaged image shows a read error and sends no `PUT`.
- In English, the menu, dialog and messages are all in English.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None added. TD-completion-photo-ui-1 is resolved.

## Follow-ups

- None
