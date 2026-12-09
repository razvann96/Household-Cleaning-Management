---
task: completion-photo
artifact: pr
branch: completion-photo
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/41
---

# feat(api): attach one photo to a completion, stored in Firebase Storage

## Summary

A household member can attach one photo (JPEG, PNG or WebP, at most 5 MB) to a completion, read it back and remove it through the API. The photo lives in Firebase Storage (bonus "Upload de fișiere în Firebase Storage"); the completion keeps only `{ contentType, size, uploadedAt }`, and undoing the completion removes the photo too. This is the API slice; the web UI follows in `completion-photo-ui`.

## Changes

- Routes in `api/src/routes/households.js`, under `/api/households/:householdId/chores/:choreId/completions/:completionId/photo`:
  - `PUT`: the raw image body (`express.raw`, limit 5 MB, mounted after the membership and ID checks, so 401/403/404 never read the body); the type is checked against both `Content-Type` and the file's first bytes; one object per completion, a new upload replaces the old one. Returns the completion with `photo`.
  - `GET`: the bytes with the stored `Content-Type` and `Cache-Control: private`.
  - `DELETE`: removes the field, then the object; 204.
  - Undo (`DELETE .../completions/:completionId`) also deletes the photo object when there was one.
- `api/src/db/photos.js` (new): photo store with `save`, `read`, `remove` at `households/<householdId>/completions/<completionId>/photo`; the path never leaves the API.
- `api/src/db/households.js`: `setCompletionPhoto` (one transaction); `deleteCompletion` reports whether a photo existed; completion records (one, history, plan, calendar) carry `photo` when set, never the storage path.
- `api/src/validation/photos.js` (new): `PHOTO_TYPES`, `MAX_PHOTO_BYTES`, `sniffImageType`, `parsePhoto`.
- `api/src/db/firestore.js`: `getBucket` on the single Admin SDK app; `api/src/config.js`, `server.js`, `app.js`: `FIREBASE_STORAGE_BUCKET` → `storageBucket` → `photoStore`.
- `api/src/middleware/errors.js`: the 413 message names the limit that was exceeded (`5 MB`, `100 kB`).
- `storage.rules` (new, deny all browser access); `firebase.json`: Storage emulator on 127.0.0.1:9199; `api/package.json`: `storage` added to the emulators of `test` and `emulators`; `api/.env.example`: `FIREBASE_STORAGE_BUCKET`, `FIREBASE_STORAGE_EMULATOR_HOST`.
- No new dependency (`@google-cloud/storage` comes with `firebase-admin`). Production code: 9 files, +271 / −19.
- Tests: `photos-api.test.js` (store, replace, 400, 413, read, delete, 404, undo, 401/403, history record), `storage-rules.test.js`, `photos-validation.test.js`, `config.test.js`.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix api run lint
```

Add the two new lines from `api/.env.example` to `api/.env`, run `npm --prefix api run emulators` and `npm --prefix api run dev`, then with a token from `npm --prefix api run token`:

```bash
curl -X PUT --data-binary @photo.jpg -H "Content-Type: image/jpeg" -H "Authorization: Bearer <token>" \
  http://localhost:3000/api/households/<id>/chores/<choreId>/completions/<choreId>--<YYYY-MM-DD>/photo
```

Manual checks from the test report (all pass):

- PUT a JPEG, PNG or WebP → 200 with `photo`; one object in the Emulator UI Storage tab; GET returns the same bytes, the stored type and `Cache-Control: private`; a second PUT replaces the object.
- GIF, mismatched bytes, `text/plain`, no `Content-Type`, empty or JSON body → 400 `Send a JPEG, PNG or WebP image`; 6 MB → 413 `Request body is larger than 5 MB`, exactly 5 MiB → 200; nothing stored on failure.
- DELETE → 204, object and field gone; unknown completion → 404 `Completion not found`; no photo → 404 `Photo not found`.
- No token → 401 (even with a 6 MB body); non-member → 403; any member may read and remove a photo.
- History items carry `{ contentType, size, uploadedAt }` and no path or bucket; a client-SDK read of the object is denied (403); undo removes the object.
- Without `FIREBASE_STORAGE_BUCKET`, PUT answers 500 and stores nothing, GET/DELETE answer 404, every other route works.

Results: API 201 passed, web 249 passed, lint clean, build succeeds.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- TD-completion-photo-1: EXIF metadata, possibly a GPS location, is stored as uploaded (no server-side image processing); removed by `completion-photo-ui`, where the browser re-encodes the downscaled image.
- Review F1 (accepted): GET labels the bytes with the content type from Firestore, not from the object, so two concurrent PUTs of different types can mislabel the photo; to record in `docs/KNOWN_ISSUES.md`.
- Review F2 (nit): the `../validation/photos.js` import in `routes/households.js` is out of path order; fix with the next change to the file.

## Follow-ups

- completion-photo-ui: add a photo after Done on Today (camera or file, downscaled in the browser), a thumbnail and a full view in History, remove the photo.
- Known issues to record: photos of a deleted chore stay in the bucket; stopping `firebase emulators:start` by ending its shell on Windows leaves the emulator processes holding the ports.
