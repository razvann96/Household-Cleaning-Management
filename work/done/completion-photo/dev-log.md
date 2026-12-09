---
task: completion-photo
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: completion-photo

The commits follow the plan's steps in the order 1, 2, 3, 4, 6, 7, 5: the route tests (Step 5) need the 413 message (Step 6) and the Storage emulator (Step 7).

## Increment 1: plan step "1. Configuration and the bucket"

- Commit: `0906bc6` feat(api): read the storage bucket from the configuration
- Changes: `api/src/config.js`: `storageBucket` from `FIREBASE_STORAGE_BUCKET`; `parseProjectId` renamed `parseOptional` and used for both; `api/src/server.js`: passes `storageBucket` to `createApp`; `api/src/db/firestore.js`: `getBucket(projectId, bucketName)` on the single app
- Decisions: none
- Tests: T13 (`config.test.js`): the bucket is read and trimmed; `null` when unset or blank
- Review focus: `getBucket` throws before `getApp`, so a missing bucket never opens an app
- Deviation from the plan: the `storageBucket` option of `createApp` moved to Increment 2, where `photoStore` uses it (alone it failed `no-unused-vars`)

## Increment 2: plan step "2. Photo store"

- Commit: `574dfe4` feat(api): add the photo store for completion photos
- Changes: `api/src/db/photos.js`: `createPhotoStore` with `save`, `read`, `remove` on `households/<householdId>/completions/<completionId>/photo`; `api/src/app.js`: option `storageBucket = null`, `photoStore` option passed to the households router
- Decisions: `photoStore` is an option of `createApp`, like the other stores, so tests could replace it
- Tests: none of its own; T1, T2, T5, T6, T8 exercise it on the emulator
- Review focus: `read` maps only `code === 404` to `null`; every other error reaches the error handler (500)
- Deviation from the plan: none

## Increment 3: plan step "3. Image check"

- Commit: `0563e9b` feat(api): check the type and first bytes of a completion photo
- Changes: `api/src/validation/photos.js`: `PHOTO_TYPES`, `MAX_PHOTO_BYTES`, `sniffImageType`, `parsePhoto`
- Decisions: `parsePhoto` has one check: an empty Buffer sniffs as `null`, so it fails the type comparison
- Tests: T12 (`photos-validation.test.js`): the three signatures, a GIF and a truncated `RIFF` give the right type or `null`
- Review focus: the WebP check needs 12 bytes (`startsWith` checks the length)
- Deviation from the plan: none

## Increment 4: plan step "4. Firestore changes"

- Commit: `8b84ebd` feat(api): store photo metadata on completions
- Changes: `api/src/db/households.js`: `toCompletionRecord` adds `photo` (explicit pick) only when stored; `deleteCompletion` returns `{ deleted: true, photo }`; new `setCompletionPhoto` (one transaction)
- Decisions: none
- Tests: none of their own; T6, T7, T8, T10 and the existing completion and history tests (T14) cover them
- Review focus: the in-transaction record sets `photo: undefined` when removing, which the spread in `toCompletionRecord` skips
- Deviation from the plan: none

## Increment 5: plan step "6. Error message for 413"

- Commit: `410830b` feat(api): name the exceeded body limit in the 413 message
- Changes: `api/src/middleware/errors.js`: the messages are functions of the error; `entity.too.large` names `formatLimit(error.limit)`
- Decisions: none
- Tests: T4 checks `5 MB`; the `100 kB` branch was checked by hand (`errorHandler` with `limit: 102400`), since `app.test.js` checks only that `error` is a string (critique suggestion)
- Review focus: `formatLimit` uses binary units (1024), as body-parser's `"100kb"` and `MAX_PHOTO_BYTES` do
- Deviation from the plan: none

## Increment 6: plan step "7. Emulator and rules"

- Commit: `a386c7e` chore(api): run the Storage emulator and deny browser access to the bucket
- Changes: `storage.rules`: deny all; `firebase.json`: `storage.rules` and the Storage emulator on 127.0.0.1:9199; `api/package.json`: `storage` in `--only` of `test` and `emulators`; `api/.env.example`: `FIREBASE_STORAGE_BUCKET`, `FIREBASE_STORAGE_EMULATOR_HOST`
- Decisions: none
- Tests: T11 (`storage-rules.test.js`): an object written with the rules disabled; a signed-in client's `getBytes` and `uploadBytes` fail
- Review focus: `storage.rules` is not formatted by Prettier (no parser), like `firestore.rules`
- Deviation from the plan: none

## Increment 7: plan step "5. Routes"

- Commit: `e046c2f` feat(api): add the completion photo routes and remove the photo on undo
- Changes: `api/src/routes/households.js`: `PUT`, `GET`, `DELETE` on `PHOTO_PATH` with `express.raw` on the PUT only; undo removes the object when `result.photo`; `TODO(TD-completion-photo-1)`
- Decisions: DELETE maps `missing` through `PHOTO_NOT_FOUND`, so a missing completion and a missing photo get their own messages (critique suggestion); GET reads the object only when the record has `photo`
- Tests: T1–T10 (`photos-api.test.js`): store, replace (one object via `getFiles`), 400 cases, 413, read with headers, delete, 404 cases with messages, undo, 401/403, history record
- Review focus: the order on PUT (object, then field, then removal when undone in between) and DELETE (field, then object); the param handlers run before `parseImage`, so 401/403/404 never read the body; `express.json` still parses an `application/json` body on PUT, which `parsePhoto` refuses (400)
- Deviation from the plan: none. The bucket name `<project>.appspot.com` and `getFiles({ prefix })` work on the emulator, so neither fallback was needed

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 201 passed, 0 failed (one earlier run had `firestore.test.js` fail without an assertion message; it passed alone and in the two runs after) |
| lint: `npm --prefix api run lint` | no problems |

Size: 9 code files, 271 insertions and 19 deletions in `api/src` (the plan estimated about 190), plus the 4 configuration files. No new dependency.

## Notes for testing

- `api/.env` needs the two new lines from `api/.env.example`; then `npm --prefix api run emulators` starts the Storage emulator with the others (Emulator UI Storage tab on port 4000).
- Manual check: `curl -X PUT --data-binary @photo.jpg -H "Content-Type: image/jpeg" -H "Authorization: Bearer <token from npm --prefix api run token>" http://localhost:3000/api/households/<id>/chores/<choreId>/completions/<choreId>--<YYYY-MM-DD>/photo`
- Without `FIREBASE_STORAGE_BUCKET`, a PUT of a valid image on an existing completion answers 500; GET and DELETE answer 404 `Photo not found` (no photo can exist); every other route works.
- No web UI yet (`completion-photo-ui`).
