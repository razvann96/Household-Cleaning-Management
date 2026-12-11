---
task: history-photo-actions
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: history-photo-actions
roadmap_item: new (follow-up `history-photo-actions` of completion-photo-ui)
---

# Scope: Photo actions in History

## Goal

A member can add, replace or remove the photo of a completion from its History row, not only right after recording it on Today; closes TD-completion-photo-ui-1 (R7–R9 of `completion-photo-ui`).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A History row has a ⋮ menu when its completion is done or partly done, or already has a photo | Given a done row without a photo, then a ⋮ button is shown; given a skipped row without a photo, then none is shown |
| R2 | The menu offers Add photo when the completion has no photo, Replace and Remove when it has one | Given a row without a photo, then the menu has only Add photo; with a photo, only Replace and Remove |
| R3 | Add photo and Replace open the device's picker and upload the shrunk JPEG with `PUT .../photo` (the existing `pickImage` and `uploadPhoto`) | Given a chosen image, then one PUT for that completion is sent and the snackbar shows "Photo added." |
| R4 | After an add or replace the row shows the new photo: its `photo` comes from the PUT answer and the thumbnail loads again | Given a replace, then the row's `photo.uploadedAt` is the answer's and the thumbnail's old blob URL is revoked |
| R5 | Remove asks for confirmation, then sends `DELETE .../photo`; the row loses its thumbnail | Given a confirmed Remove, then one DELETE is sent and the row has no thumbnail; Cancel sends nothing |
| R6 | A file that cannot be read, or a failed PUT or DELETE, shows a translated error in the snackbar and leaves the row as it was | Given a 500 on DELETE, then the error is shown and the thumbnail stays |
| R7 | Outcomes are shown in one snackbar on the History page | Given a successful remove, then the page snackbar shows "Photo removed." |
| R8 | All new text in Romanian and English; the ⋮ button and menu items are at least 44 px; the full-size dialog stays a viewer with Close | Given the Romanian locale, then the menu, confirmation and messages are Romanian |

## Out of scope

- Replace or Remove inside the full-size dialog (menu only, the user's choice).
- Add photo on skipped or postponed rows; photos for a room check-off.
- Any API change: PUT, GET and DELETE `.../photo` exist (completion-photo, D144–D148).
- History filters (`history-filters-ui`), a photo upload progress bar, offline queues.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Page snackbar for outcomes | one place, like Today's notices | not next to the row | chosen |
| Message inline under the row | clear context | takes list space, needs clearing | rejected |
| Actions in the ⋮ menu only | one place, smaller change | one more tap after viewing | chosen |
| Actions also in the full-size dialog | handy after viewing | duplicated controls, more lines | rejected |
| Add photo on every status | simplest rule | a photo of a skipped chore is odd; Today allows only done and partly done (R1 of completion-photo-ui) | rejected |

Sources:

- https://vuetifyjs.com/en/components/menus/
- https://vuetifyjs.com/en/components/snackbars/
- https://developer.mozilla.org/en-US/docs/Web/API/URL/revokeObjectURL_static

## Constraints and assumptions

- Vuetify `v-menu`, `v-dialog` and `v-snackbar` as already used (`ChoreRow.vue`, `TodayNotice.vue`); no new dependency.
- `web/src/photos.js` (`pickImage`, `uploadPhoto`, `photoFailure`) and `http.js` (`del`) are reused; the picker opens synchronously in the tap handler.
- PUT answers the updated completion with `photo`; DELETE answers 204; any member may change any completion's photo (D78).
- `HistoryPhoto.vue` already reloads when `photo.uploadedAt` changes and revokes old blob URLs.

## Impact

- Code areas touched: `HistoryRow.vue`, `HistoryPhoto.vue` (TODO removed), a new row-menu or remove-confirmation component, `stores/history.js` (replace a completion's `photo`), `photos.js` (a remove helper), `HistoryView.vue` (snackbar), the photo locale files.
- Blast radius: low: History page only; no API or data change.
- Increment budget: fits (estimated 120–180 production lines, about 7 files, no dependency).

## Split and placeholders

None.

## Follow-ups

- None new.

## Open questions

- None
