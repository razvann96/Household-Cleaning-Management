---
task: completion-photo
artifact: scope
version: 1
status: confirmed          # draft | confirmed (only after the user confirms)
branch: completion-photo
roadmap_item: completion-photo
---

# Scope: Completion photo (API)

## Goal

A household member can attach one photo to a completion, read it back and remove it through the API; the photo lives in Firebase Storage (bonus "Upload de fișiere în Firebase Storage"), and undoing the completion removes it too.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `PUT /api/households/:householdId/chores/:choreId/completions/:completionId/photo` stores the request body (one JPEG, PNG or WebP image) in Firebase Storage | Given a member and an existing completion, when they PUT a JPEG with `Content-Type: image/jpeg`, then 200 with the completion, whose `photo` is `{ contentType, size, uploadedAt }`, and the object exists in the bucket |
| R2 | One photo per completion: a new upload replaces the old one | Given a completion with a PNG photo, when a JPEG is PUT, then the completion's `photo.contentType` is `image/jpeg` and only one object exists for it |
| R3 | Only JPEG, PNG and WebP are accepted, checked by the header and the file's first bytes | Given `Content-Type: image/gif`, or `image/jpeg` with bytes that are not a JPEG, or an empty body, then 400 and nothing is stored |
| R4 | At most 5 MB per photo | Given a 6 MB body, then 413 and nothing is stored |
| R5 | `GET .../completions/:completionId/photo` streams the photo with its content type | Given a completion with a photo, when a member GETs it, then 200, the stored `Content-Type` and the same bytes; `Cache-Control: private` |
| R6 | `DELETE .../completions/:completionId/photo` removes the photo | Given a completion with a photo, then 204, the object is gone and the completion has no `photo` |
| R7 | A missing completion or a completion without a photo answers 404 | Given an unknown completion ID, PUT, GET and DELETE answer 404; given a completion without a photo, GET and DELETE answer 404 |
| R8 | Undoing a completion (`DELETE .../completions/:completionId`) also deletes its photo | Given a completion with a photo, when it is undone, then 204 and the object is gone |
| R9 | Only members of the household reach the photo routes | Given no token, then 401; given a signed-in non-member, then 403 (the existing `authenticate` + `requireMember` chain) |
| R10 | Completion reads (`GET` one, the history list) carry `photo` when set | Given a completion with a photo, then the history list item has `photo: { contentType, size, uploadedAt }` and never the storage path |
| R11 | The Storage emulator runs in development and tests; `storage.rules` deny all browser access | Given `npm --prefix api test`, then the tests run against the Firestore, Auth and Storage emulators, and a client-SDK read of any object is denied |

## Out of scope

- Any web UI: taking or choosing the photo on Today, the thumbnail in History, browser-side downscaling (follow-up `completion-photo-ui`).
- More than one photo per completion; notes or captions (the brief's "notă", v3).
- Image processing on the server (resizing, thumbnails, EXIF stripping); recorded as tech debt if EXIF location data matters.
- Deleting photos when a chore is deleted (its completions, the history, stay too) or a household is deleted (no such route).
- Signed URLs and public links.
- Deploying the bucket and its rules (`deploy`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Raw body (`express.raw`, `limit: "5mb"`) to the API, saved with the Admin SDK | no new dependency; the API checks membership and bytes; matches "writes go through the API" | the whole image is held in memory (5 MB max) | chosen |
| Multipart upload with `multer` 2.x | the classic form upload | one new runtime dependency; no extra value for one file | rejected |
| Browser uploads with the Storage client SDK and `storage.rules` checking membership | no API bandwidth | not "through the API"; authorization duplicated in rules | rejected |
| Read through the API (stream, the web makes a blob URL) | same auth as every route; works on the emulator | the API carries the bytes | chosen |
| Signed read URLs | the browser loads the image directly | needs a signing service account; awkward on the emulator | rejected |

Sources:

- https://firebase.google.com/docs/emulator-suite/connect_storage
- https://expressjs.com/en/resources/middleware/multer
- https://fast.io/resources/express-file-upload-limit.md

## Constraints and assumptions

- `firebase-admin` 14 (already installed) provides `getStorage()`; it uses the emulator when `FIREBASE_STORAGE_EMULATOR_HOST` is set (no `http://`). The emulator supports object upload, read and delete, not bucket APIs.
- The bucket name comes from a new environment variable (`FIREBASE_STORAGE_BUCKET`, in `api/.env.example`); the emulator accepts the demo project's default bucket.
- One object per completion at a fixed path derived from the household and completion IDs; the path never leaves the API (API-9).
- Any household member may add, replace or remove any completion's photo, like undo (D78).
- The photo routes reuse the existing param checks for `householdId`, `choreId` and `completionId`.

## Impact

- Code areas touched: `api/src/routes/households.js`, a new storage module for photos (`api/src/db/`), `api/src/db/households.js` (the `photo` field, undo), `api/src/db/firestore.js` or a sibling for the bucket, a small image check in `api/src/validation/`, `firebase.json`, a new `storage.rules`, `api/package.json` scripts, `api/.env.example`.
- Blast radius: low to medium: new routes only, plus one change to completion undo and to the completion shape.
- Increment budget: fits (estimated about 150–200 production lines, about 8 files, no new runtime dependency).

## Split and placeholders

This task is the API slice; the UI comes in `completion-photo-ui`. No placeholder is needed: the API works on its own and no existing screen changes.

## Follow-ups

- completion-photo-ui: add a photo after Done on Today (camera or file, downscaled in the browser), a thumbnail and a full view in History, remove the photo.

## Open questions

- None
