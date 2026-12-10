---
task: completion-photo-ui
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: completion-photo-ui
roadmap_item: new (follow-up `completion-photo-ui` of completion-photo)
---

# Scope: Completion photo in the web app

## Goal

A member can add a photo to a chore they just recorded on Today, and see, add, replace or remove the photos of completions in History; the browser shrinks the photo and drops its EXIF data before upload.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The Today snackbar offers "Add photo" after Done, Partial and Yesterday (not Skip, Postpone or a room check-off) | Given a chore recorded as Done, when the snackbar shows, then it has Add photo next to Undo; after Skip it has no Add photo |
| R2 | Add photo opens the device's picker (camera or file, `accept="image/*"`) and uploads the chosen image to `PUT .../completions/:completionId/photo` | Given a chosen image, then one PUT with `Content-Type: image/jpeg` is sent for that completion and a success notice is shown |
| R3 | Before upload the browser scales the image to at most 1600 px on its longest side and re-encodes it as JPEG (quality 0.8) with the Canvas API, so EXIF (GPS) is dropped | Given a 4000×3000 image, then the uploaded blob is `image/jpeg` and 1600×1200; a smaller image keeps its size |
| R4 | An image the browser cannot decode, or a failed upload, shows a translated error and changes nothing | Given a non-image file or a 413/400/network failure, then an error message is shown and the completion keeps its previous photo state |
| R5 | A History row whose completion has `photo` shows a thumbnail, loaded from `GET .../photo` (with the token) when the row comes into view | Given a completion with a photo, when its row is visible, then an image from a blob URL is shown; rows without `photo` send no photo request |
| R6 | Tapping the thumbnail opens the photo full size in a dialog | Given a thumbnail, when tapped, then a dialog shows the full image with Close |
| R7 | Each History row has a ⋮ menu with Add photo (no photo) or Replace and Remove (with a photo) | Given a row without a photo, then the menu offers only Add photo; with a photo, Replace and Remove |
| R8 | Remove asks for confirmation, then sends `DELETE .../photo` and the row loses its thumbnail | Given a confirmed Remove, then 204 and the row has no thumbnail; Cancel sends nothing |
| R9 | After an add or replace in History the row shows the new photo | Given a replace, then the row's `photo` comes from the PUT answer and the thumbnail is reloaded |
| R10 | Blob URLs are revoked when the row or dialog no longer needs them | Given a thumbnail, when its row unmounts or the photo is replaced or removed, then `URL.revokeObjectURL` is called for the old URL |
| R11 | API: `GET .../photo` sends the content type stored on the object, not the Firestore copy (TD-completion-photo-F1); the import-order nit TD-completion-photo-F2 is fixed | Given an object saved as `image/png` while the completion says `image/jpeg`, then GET answers `Content-Type: image/png` |
| R12 | All new text in Romanian and English; touch targets at least 44 px | Given the Romanian locale, then the snackbar, menu, dialogs and errors show Romanian text |

## Out of scope

- A photo for a room check-off (several completions) or for Skip and Postpone.
- Notes or captions, more than one photo per completion.
- Photos on the Room or All chores pages; offline upload queues; progress bars.
- Server-side image processing or thumbnails (the thumbnail is the same image, scaled by CSS).
- Deleting photos with their chore (KI-completion-photo-2 stays).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Canvas API: `createImageBitmap` + canvas `toBlob("image/jpeg", 0.8)` | no dependency; re-encoding drops EXIF; JPEG encoding works in every browser | lossy; HEIC decoding depends on the browser | chosen |
| `browser-image-compression` 2.0.2 | handles orientation and size targets | one runtime dependency, inactive maintenance; keeps JPEG EXIF since 2.0.1 | rejected |
| `compressorjs` | small, canvas-based | one runtime dependency for what the Canvas API does | rejected |
| WebP output | smaller files | Safari's `toBlob` returns PNG for `image/webp` | rejected |
| Thumbnail loaded on view, full view in a dialog | a preview in the list, few requests | one GET per visible photo | chosen |
| Icon only, photo on tap | fewest requests | no preview | rejected |

Sources:

- https://developer.mozilla.org/en-US/docs/Web/api/HTMLCanvasElement/toBlob
- https://caniuse.com/mdn-api_htmlcanvaselement_toblob_type_parameter_webp
- https://bugs.webkit.org/show_bug.cgi?id=226950
- https://www.github.com/Donaldcwl/browser-image-compression/releases
- https://classic.yarnpkg.com/en/package/browser-image-compression
- https://npmjs.com/package/compressorjs

## Constraints and assumptions

- The photo API exists (completion-photo, D144–D148): PUT raw body ≤ 5 MB (JPEG, PNG, WebP), GET with `Cache-Control: private`, DELETE 204; any member may change any completion's photo (D78).
- `web/src/api/http.js` stays the only module that calls the API (VUE-3); it gains a binary PUT and a blob GET.
- `createImageBitmap` applies the EXIF orientation by default in current browsers, so a rotated phone photo stays upright after re-encoding.
- The POST completion answer carries the completion ID needed by the snackbar's Add photo.

## Impact

- Code areas touched: `api/src/db/photos.js`, `api/src/routes/households.js`; `web/src/api/http.js`, a new image-shrink module, `web/src/stores/history.js` (or a small photo store), `TodayView.vue`, `HistoryRow.vue`, a new photo component (thumbnail, full view, remove confirmation), the two locale files.
- Blast radius: low to medium: new UI on two pages; one API read changes its header source.
- Increment budget: fits, but close (estimated 250–300 production lines, about 10 files, no new dependency). If planning finds it larger, the History add/replace (R7, R9) splits to a follow-up.

## Split and placeholders

None planned; see the budget note above.

## Follow-ups

- None new.

## Open questions

- None
