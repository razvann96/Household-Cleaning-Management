---
task: completion-photo
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Completion photo (API)

## Summary

Three routes under `.../completions/:completionId/photo` (PUT, GET, DELETE) store one image per completion in Firebase Storage at a fixed path, through a new photo store built on the Admin SDK. The completion document keeps only `{ contentType, size, uploadedAt }`, which the completion reads return. Undo deletes the object when the completion had a photo. The Storage emulator joins the test and development emulators, and `storage.rules` deny every browser access.

## Context

- `api/src/db/firestore.js`: the only module that starts the Admin SDK (DATA-4); `getApp` is private and lazy; `closeDb` deletes the app (and its Storage client with it).
- `firebase-admin` 14.5.1 ships `@google-cloud/storage` 8.4.0 as an optional dependency, installed by `npm ci` (checked in `node_modules`); `firebase-admin/storage` turns `FIREBASE_STORAGE_EMULATOR_HOST` into `STORAGE_EMULATOR_HOST` (`lib/storage/storage.js:43`). No new dependency.
- `api/src/routes/households.js`: `router.param` handlers check `householdId` (member), `choreId` (ID_PATTERN) and `completionId` (`<choreId>--<day>`) before any route middleware runs, so a route-level body parser reads nothing for a 401/403/404 (SEC-5, SEC-9).
- `api/src/db/households.js`: `deleteCompletion` (one transaction, D78), `getCompletion`, `toCompletionRecord` (explicit pick, API-9), used by every completion read.
- `api/src/middleware/errors.js`: maps `entity.too.large` to a fixed "larger than 100 kB" text (checked by `app.test.js`), wrong for a 5 MB limit.
- `firestore.rules` let members read raw completion documents (realtime-today), so the document must never hold the storage path.
- Existing tests build the app without a bucket; nothing outside the photo routes may touch Storage (TEST-7).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/config.js` | modify | `storageBucket` from `FIREBASE_STORAGE_BUCKET` (`null` when unset or blank) |
| 2 | `api/src/server.js` | modify | pass `storageBucket` to `createApp` |
| 3 | `api/src/app.js` | modify | option `storageBucket = null`, `photoStore = createPhotoStore(firebaseProjectId, storageBucket)`, passed to the households router |
| 4 | `api/src/db/firestore.js` | modify | `getBucket(projectId, bucketName)` |
| 5 | `api/src/db/photos.js` | create | storage module for photo objects (DATA-1): `save`, `read`, `remove` |
| 6 | `api/src/db/households.js` | modify | `setCompletionPhoto`; `deleteCompletion` reports `photo`; `photo` in `toCompletionRecord` |
| 7 | `api/src/validation/photos.js` | create | `PHOTO_TYPES`, `MAX_PHOTO_BYTES`, pure `sniffImageType(buffer)`, `parsePhoto(type, body)` |
| 8 | `api/src/routes/households.js` | modify | the three photo routes; undo removes the object |
| 9 | `api/src/middleware/errors.js` | modify | the 413 message names the limit that was exceeded |
| 10 | `storage.rules` | create | deny all reads and writes |
| 11 | `firebase.json` | modify | `storage.rules`, Storage emulator 127.0.0.1:9199 |
| 12 | `api/package.json` | modify | `storage` in `--only` of `test` and `emulators` |
| 13 | `api/.env.example` | modify | `FIREBASE_STORAGE_BUCKET`, `FIREBASE_STORAGE_EMULATOR_HOST` |

## Steps

### Step 1. Configuration and the bucket

`loadConfig` adds `storageBucket: parseOptional(env.FIREBASE_STORAGE_BUCKET)` (the trim rule of `parseProjectId`, reused under a general name). `server.js` passes it; `createApp` takes `storageBucket = null`. In `firestore.js`:

```javascript
import { getStorage } from "firebase-admin/storage";
// Same app as the database (DATA-4). Lazy: only the photo routes need a bucket, so the API and
// every other route run without FIREBASE_STORAGE_BUCKET (the photo routes then answer 500).
export function getBucket(projectId, bucketName) {
  if (!bucketName) {
    throw new Error("FIREBASE_STORAGE_BUCKET is not set");
  }
  return getStorage(getApp(projectId)).bucket(bucketName);
}
```

### Step 2. Photo store (`db/photos.js`)

`createPhotoStore(projectId, bucketName)` calls `getBucket` only inside its methods. One object per completion at `households/<householdId>/completions/<completionId>/photo`, with no extension, so a replace overwrites it (R2); both IDs passed the param checks (SEC-9). The path never leaves this module (API-9).

- `save(householdId, completionId, buffer, contentType)`: `file.save(buffer, { contentType, resumable: false })` (one request, at most 5 MB).
- `read(householdId, completionId)`: `(await file.download())[0]`, or `null` when the error's `code` is 404.
- `remove(householdId, completionId)`: `file.delete({ ignoreNotFound: true })`.

`read` buffers the object (at most 5 MB) instead of streaming it: a missing object can then still answer 404, while a stream error after the headers would cut the response. The scope's "streams" wording changes; R5's acceptance criterion does not.

### Step 3. Image check (`validation/photos.js`)

`PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"]`, `MAX_PHOTO_BYTES = 5 * 1024 * 1024`. `sniffImageType(buffer)` returns the type its first bytes show, else `null`: JPEG `FF D8 FF`; PNG `89 50 4E 47 0D 0A 1A 0A`; WebP `RIFF` at 0 and `WEBP` at 8. `parsePhoto(declared, body)` → `{ value: { contentType, size } }` or `{ error }`, where `declared` is `req.is(PHOTO_TYPES)` (the matched type or `false`): 400 unless `body` is a non-empty Buffer whose sniffed type equals `declared` (R3). The message: `Send a JPEG, PNG or WebP image`.

### Step 4. Firestore changes (`db/households.js`)

- `toCompletionRecord` adds `photo` only when stored: `...(photo && { photo: { contentType, size, uploadedAt: toIso(uploadedAt) } })`, so records without a photo keep their current shape (existing tests) (R10).
- `deleteCompletion` returns `{ deleted: true, photo: Boolean(photo) }`, `photo` read from the same `completion.data()`.
- `setCompletionPhoto(householdId, completionId, photo)`: one transaction (DATA-5); `photo` is `{ contentType, size, uploadedAt: Date }` or `null` (remove):

```javascript
async setCompletionPhoto(householdId, completionId, photo) {
  const ref = household(householdId).collection("completions").doc(completionId);
  return getDb(projectId).runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) {
      return { missing: "completion" };
    }
    if (!photo && !snapshot.get("photo")) {
      return { missing: "photo" };
    }
    // Never the path or the bucket: members' browsers read this document (firestore.rules).
    tx.update(ref, { photo: photo ?? FieldValue.delete() });
    const data = { ...snapshot.data(), photo: photo ?? undefined };
    return { completion: toCompletionRecord(ref.id, data) };
  });
}
```

`toIso` already accepts a Date about to be written.

### Step 5. Routes (`routes/households.js`)

The router takes `photoStore`. `const PHOTO_PATH = "/:householdId/chores/:choreId/completions/:completionId/photo"`. The body parser is mounted on the PUT route only, after the param handlers:

```javascript
const parseImage = express.raw({ type: PHOTO_TYPES, limit: MAX_PHOTO_BYTES });
// A body of another type is not read: req.body stays undefined and parsePhoto answers 400.
router.put(PHOTO_PATH, parseImage, async (req, res) => {
  const parsed = parsePhoto(req.is(PHOTO_TYPES), req.body);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }
  const { householdId, completionId } = req.params;
  if (!(await householdStore.getCompletion(householdId, completionId))) {
    return res.status(404).json({ error: "Completion not found" });
  }
  await photoStore.save(householdId, completionId, req.body, parsed.value.contentType);
  const result = await householdStore.setCompletionPhoto(householdId, completionId, {
    ...parsed.value,
    uploadedAt: now(),
  });
  if (result.missing) {
    // Undone between the read and the update: the object must not outlive its completion.
    await photoStore.remove(householdId, completionId);
    return res.status(404).json({ error: "Completion not found" });
  }
  res.json(result.completion);
});
```

- GET: `getCompletion`; no completion → 404 `Completion not found`; no `photo` → 404 `Photo not found`; `photoStore.read` → `null` → 404 `Photo not found`; else `res.set({ "Content-Type": photo.contentType, "Cache-Control": "private" }).send(bytes)` (R5, R7).
- DELETE: `setCompletionPhoto(householdId, completionId, null)`; `missing` → 404 with the message above; then `photoStore.remove` (ignores not found) and 204 (R6). Field first, so a failed object delete leaves only an invisible object that the next PUT overwrites.
- Undo (`DELETE .../completions/:completionId`): after `result.deleted`, `if (result.photo) await photoStore.remove(...)` (R8). Without a photo nothing touches Storage, so the existing undo tests need no bucket.
- `express` is imported for `express.raw` (the file imports only `Router` today).

### Step 6. Error message for 413 (`middleware/errors.js`)

`entity.too.large` gets `Request body is larger than ${formatLimit(error.limit)}`: whole MB from 1 MB up (`5 MB`), else kB (`100 kB`), so the JSON test keeps its text and the photo route says `5 MB` (R4).

### Step 7. Emulator and rules

- `storage.rules`: `rules_version = '2'; service firebase.storage { match /b/{bucket}/o { match /{allPaths=**} { allow read, write: if false; } } }`, with a comment: only the API, through the Admin SDK, touches photos (SEC-11, SEC-12).
- `firebase.json`: `"storage": { "rules": "storage.rules" }`; `emulators.storage`: host 127.0.0.1, port 9199.
- `api/package.json`: `--only firestore,auth,storage` in `test` and `emulators` (`emulators:exec` sets `FIREBASE_STORAGE_EMULATOR_HOST`).
- `api/.env.example`: `FIREBASE_STORAGE_BUCKET=demo-household-cleaning.appspot.com` and `FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199`, each with a one-line comment like the others.

## Interfaces and data

| Method and path (under `/api/households/:householdId/chores/:choreId/completions/:completionId`) | Request | Responses |
| --- | --- | --- |
| `PUT /photo` | body: the image bytes; `Content-Type` `image/jpeg`, `image/png` or `image/webp` | 200 the completion (with `photo`); 400 wrong type, bad bytes, empty; 413 over 5 MB; 401, 403, 404 |
| `GET /photo` | none | 200 the bytes, stored `Content-Type`, `Cache-Control: private`; 401, 403, 404 (no completion, no photo) |
| `DELETE /photo` | none | 204; 401, 403, 404 |

- Completion document and record: optional `photo: { contentType, size, uploadedAt }` (`uploadedAt` a Timestamp, ISO in the API; absent when unset). Every completion read (one, history, plan, calendar) returns it when set.
- Storage object: `households/<householdId>/completions/<completionId>/photo` in `FIREBASE_STORAGE_BUCKET`, with its content type.
- Configuration: `FIREBASE_STORAGE_BUCKET`, `FIREBASE_STORAGE_EMULATOR_HOST`. No new dependency.

## Tests

New HTTP tests in `api/test/photos-api.test.js` (TEST-2): the app with `storageBucket: \`${PID}.appspot.com\``, its own uids and household (TEST-4), the completion written directly with `getDb` like `completions-api.test.js`, the objects checked with `getBucket`. Image fixtures: a few bytes after each signature.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/photos-api.test.js` | PUT a JPEG → 200, `photo` `{ contentType, size, uploadedAt }`, the object exists with those bytes | R1 | new |
| T2 | same | PUT a PNG, then a JPEG → `contentType` `image/jpeg`, `getFiles({ prefix })` finds one object | R2 | new |
| T3 | same | `image/gif`, `image/jpeg` with PNG bytes and an empty JPEG body → 400 each; no `photo` field, no object | R3 | new |
| T4 | same | a 6 MB JPEG body → 413 `Request body is larger than 5 MB`; nothing stored | R4 | new |
| T5 | same | GET → 200, stored type, same bytes, `Cache-Control: private` | R5 | new |
| T6 | same | DELETE → 204; no object; the completion has no `photo`; GET then 404 | R6 | new |
| T7 | same | unknown completion: PUT, GET, DELETE → 404; completion without photo: GET, DELETE → 404 | R7 | new |
| T8 | same | undo of a completion with a photo → 204 and no object | R8 | new |
| T9 | same | PUT and GET without a token → 401; as a non-member → 403 | R9 | new |
| T10 | same | history list item has `photo`, and no key outside `{ contentType, size, uploadedAt }` | R10 | new |
| T11 | `api/test/storage-rules.test.js` | rules-unit-testing with `storage: { rules }`: an object uploaded with rules disabled; a signed-in client's `getBytes` and `uploadBytes` fail. Never `clearStorage()` (shared emulator) | R11 | new |
| T12 | `api/test/photos-validation.test.js` | `sniffImageType` for the three signatures and a GIF → `null` | R3 | new |
| T13 | `api/test/config.test.js` | `FIREBASE_STORAGE_BUCKET` read, `null` when unset or blank | R11 | new |
| T14 | `api/test/app.test.js`, `completions-api.test.js`, `history-api.test.js` and the rest | the 100 kB message, undo without photo, record shapes | all | existing |

Commands: `npm --prefix api test` (now with the Storage emulator) and `npm --prefix api run lint`; the web is untouched. Manual: `npm --prefix api run emulators`, then `curl -X PUT --data-binary @photo.jpg -H "Content-Type: image/jpeg"` with a `npm --prefix api run token` token → 200; the object shows in the Emulator UI Storage tab.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| EXIF metadata (possibly GPS) is stored as uploaded (`tech-debt.md`, `TODO(TD-completion-photo-1)` in `routes/households.js`) | no image processing on the server (out of scope) | `completion-photo-ui` (the browser re-encodes the downscaled image, which drops EXIF) |

## Size

- Production code: about 190 changed lines in 9 code files (routes ~75, `db/households.js` ~30, `db/photos.js` ~30, `validation/photos.js` ~30, `errors.js` ~8, `firestore.js` ~8, `config.js` ~4, `app.js` ~4, `server.js` 1), plus 4 configuration files (`storage.rules` new ~12, `firebase.json` ~8, `package.json` 2, `.env.example` 4); new runtime dependencies: none
- Increment budget: fits

## Risks

- The Storage emulator may refuse an arbitrary bucket name: `<project>.appspot.com` is the demo project's default; fallback `<project>.firebasestorage.app`, checked in the first test run.
- `getFiles({ prefix })` on the emulator: fallback for T2 is `exists()` plus `getMetadata().contentType`.
- `@google-cloud/storage` is an optional dependency of `firebase-admin`: `npm ci --omit=optional` would drop it; record in `ARCHITECTURE.md` (task-doc-updates).
- Firestore and Storage are not atomic: the order in Step 5 leaves at most an unreferenced object (overwritten by the next PUT), never a `photo` field without its object; if one appears anyway, GET answers 404.
- Photos of a deleted chore stay (out of scope); a known issue for task-doc-updates.

## Changes since the previous version

None (version 1).
