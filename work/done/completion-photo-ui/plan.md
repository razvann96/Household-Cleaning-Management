---
task: completion-photo-ui
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Completion photo in the web app

## Summary

Today's snackbar moves into its own component, `TodayNotice.vue` (TD-today-room-checkoff-F1, VUE-1), and gets Add photo after Done, Partly done and Did it yesterday. The picked image is shrunk to at most 1600 px and re-encoded as JPEG in the browser, which drops EXIF, then sent with `PUT .../photo`. A History row with a photo shows a thumbnail, loaded through the API when the row comes into view, and opens it full size in a dialog. The API's GET labels the bytes with the object's own content type (TD-completion-photo-F1). Budget split, as the user decided: the History ⋮ menu with Add photo, Replace and Remove (R7, R8, R9) moves to the follow-up `history-photo-actions`.

## Context

- `api/src/db/photos.js`: `read` returns the bytes only; `routes/households.js:807` labels them with `completion.photo.contentType`. No test fakes `photoStore` (`grep -rn photoStore api/test`).
- `web/src/api/http.js`: JSON only; token, network and error handling inline in `request`.
- `TodayView.vue` (238 lines, over VUE-1's ~200; TD-today-room-checkoff-F1 asks the next task that grows it to move the snackbar out): `done` = `{ completion, action, until }` or a room answer; the snackbar remounts on `noticeKey`; `message` is the page alert; `notice`, `undoable`, `undoing`, `onUndo` and the `v-snackbar` (lines 25, 40–57, 98–110, 218–236) serve only the snackbar.
- `HistoryRow.vue` renders one completion; the API's list rows already carry `photo` (completion-photo, R10). History rows are keyed by `completion.id`, so a reload reuses a row with a new object.
- VUE-2: nothing here changes store state (Today's upload changes no shown data; the thumbnail is read-only).
- jsdom lacks `createImageBitmap`, canvas, `URL.createObjectURL`, `IntersectionObserver`; `HistoryView.spec`/`TodayView.spec` mock `http.js` by spreading the real module. Locales: one folder per feature (`i18n/index.js`), parity in `locales.spec.js`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/db/photos.js` | modify | `read` → `{ bytes, contentType }` from the object (R11) |
| 2 | `api/src/routes/households.js` | modify | GET uses the object's type; import order (TD-F2); PUT comment instead of TODO(TD-completion-photo-1) |
| 3 | `web/src/api/http.js` | modify | shared `send`; Blob bodies in `request`; `getBlob` |
| 4 | `web/src/photos.js` | create | `fitWithin`, `shrinkPhoto`, `pickImage`, `uploadPhoto`, `loadPhoto`, `photoFailure` |
| 5 | `web/src/views/TodayView.vue` | modify | snackbar code moved out; renders `TodayNotice` |
| 6 | `web/src/components/TodayNotice.vue` | create | the snackbar: notice text, Undo (moved), Add photo (R1, R2, R4) |
| 7 | `web/src/components/HistoryPhoto.vue` | create | thumbnail loaded on view, full view dialog, blob URL lifecycle (R5, R6, R10) |
| 8 | `web/src/components/HistoryRow.vue` | modify | shows `HistoryPhoto` when the completion has `photo` |
| 9 | `web/src/i18n/locales/photo/ro.json` | create | `photo.*` texts (R12) |
| 10 | `web/src/i18n/locales/photo/en.json` | create | same keys in English |

## Steps

### Step 1. API: the object's content type (R11, TD-completion-photo-F1, F2)

`read` fetches the bytes and the object's metadata together; a 404 from either is `null`:

```javascript
async read(householdId, completionId) {
  const target = file(householdId, completionId);
  try {
    const [[bytes], [metadata]] = await Promise.all([target.download(), target.getMetadata()]);
    return { bytes, contentType: metadata.contentType };
  } catch (error) {
    if (error.code === 404) {
      return null;
    }
    throw error;
  }
},
```

In GET: `const photo = completion.photo ? await photoStore.read(...) : null;`, 404 when `!photo`, then `"Content-Type": photo.contentType` and `.send(photo.bytes)`. Move the `../validation/photos.js` import after `../validation/households.js` (TD-completion-photo-F2). Replace the `TODO(TD-completion-photo-1)` line with a why-comment: the web app re-encodes photos, which drops EXIF; another client's bytes are stored as sent.

### Step 2. `http.js`: binary PUT and blob GET (VUE-3)

Move the token, `fetch`, network and error code from `request` into a private `send(method, path, { headers, body })` that returns the `ok` response or throws `ApiError` (an error answer is JSON, also for a blob GET). Then:

```javascript
export async function request(method, path, body) {
  const headers = { Accept: "application/json" };
  let payload;
  if (body instanceof Blob) {
    headers["Content-Type"] = body.type; // a photo: the raw bytes (D144)
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  return readJson(await send(method, path, { headers, body: payload }));
}

// A photo's bytes (D145); the caller makes the blob URL.
export const getBlob = async (path) => (await send("GET", path, { headers: {} })).blob();
```

`put(path, blob)` then sends a photo unchanged. Existing `http.spec.js` tests keep passing (TEST-7).

### Step 3. `web/src/photos.js` (R2, R3, R4)

- `MAX_SIDE = 1600`, `JPEG_QUALITY = 0.8`; pure `fitWithin(width, height, max = MAX_SIDE)` → `{ width, height }`, scale `min(1, max / max(width, height))`, rounded (JS-8).
- `shrinkPhoto(file)` always re-encodes, also when no scaling is needed, so EXIF never survives:

```javascript
export async function shrinkPhoto(file) {
  // Rejects for a file the browser cannot decode (R4). The default orientation applies EXIF
  // rotation, so a phone photo stays upright; no options: older browsers reject unknown values.
  const bitmap = await createImageBitmap(file);
  const size = fitWithin(bitmap.width, bitmap.height);
  const canvas = Object.assign(document.createElement("canvas"), size);
  try {
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff"; // transparent PNG areas become white, not black, in a JPEG
    context.fillRect(0, 0, size.width, size.height);
    context.drawImage(bitmap, 0, 0, size.width, size.height);
  } finally {
    bitmap.close();
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
  if (blob?.type !== "image/jpeg") {
    throw new Error("The photo could not be encoded as JPEG");
  }
  return blob;
}
```

- `pickImage()` → `Promise<File | null>`: removes an earlier picker input (fixed `id`), appends a hidden `<input type="file" accept="image/*">` to `document.body` (detached inputs are unreliable on iOS Safari), resolves on `change` (`files[0] ?? null`) or `cancel` (`null`), then removes it. `input.click()` runs before any `await`: call it synchronously in the tap handler.
- Private `photoPath(householdId, completion)` = `` `/households/${householdId}/chores/${completion.chore.id}/completions/${completion.id}/photo` ``.
- `uploadPhoto(householdId, completion, file)`: `put(photoPath(...), await shrinkPhoto(file))`, resolves with the updated completion.
- `loadPhoto(householdId, completion)`: `getBlob(photoPath(...))`.
- `photoFailure(error)`: an `ApiError` → `failureMessage("photo.error.upload", error)` (a 413 reads as `errors.server`, enough for R4); anything else (decode, encode) → `{ type: "error", key: "photo.error.read" }`.

### Step 4. Today: `TodayNotice.vue` with Add photo (R1, R2, R4, TD-today-room-checkoff-F1)

Move, unchanged in behaviour, from `TodayView.vue` into the new component: the `notice` and `undoable` computeds, `undoing`, `onUndo` and the `v-snackbar` with its test IDs (`undo-snackbar`, `undo`), and the `noticeOf`/`roomNotice` imports. `TodayView.vue` drops `locale` from `useI18n()`, `noticeOf` (keeps `completionBody` on that import) and `roomNotice`; it keeps `failureMessage`, `done`, `snackbar`, `noticeKey`, `showNotice` and `message`, and renders, where the snackbar was:

`<TodayNotice v-model="snackbar" :done="done" :notice-key="noticeKey" @message="(next) => (message = next)" />`, always mounted, so an upload or undo still reports after its snackbar closed.

`TodayNotice.vue`:

- `const open = defineModel({ type: Boolean, required: true })`; props `done` (`Object`, default `null`) and `noticeKey` (`Number`, required); `emit("message", value)` with a page alert or `null`. The inner `v-snackbar` gets `:key="noticeKey"` and `v-model="open"`. The key stays on the inner snackbar, not on the component: a remounted component would drop the late `message` emit of an upload still running (Vue ignores emits from an unmounted instance).
- `onUndo` uses `usePlanStore()` directly (`plan.undoAll` / `plan.undo`, as today) and reports through `emit("message", …)` where it set `message` (`null` first, then `failureMessage("today.error.undo", error)`).
- `PHOTO_ACTIONS = ["done", "partial", "yesterday"]`; `photoable = computed(() => PHOTO_ACTIONS.includes(props.done?.action))`. A room answer has no `action`, Skip and Postpone are not listed (R1).
- In `#actions`, before Undo: `v-btn v-if="photoable"`, `min-height="44"`, `data-testid="add-photo"`, text `photo.add`, `@click="onAddPhoto"`.
- `onAddPhoto` captures the completion at tap time (a later notice may replace `done`), opens the picker in the same tick, closes the snackbar and reports through the page alert, since the snackbar is gone:

```javascript
async function onAddPhoto() {
  const { completion } = props.done;
  const picking = pickImage(); // before any await: the tap's user activation opens the picker
  open.value = false;
  emit("message", null);
  const file = await picking;
  if (!file) {
    return; // cancelled: nothing sent
  }
  try {
    await uploadPhoto(household.currentId, completion, file);
    emit("message", { type: "success", key: "photo.added" });
  } catch (error) {
    emit("message", photoFailure(error)); // the completion keeps its photo state (R4)
  }
}
```

`household` is `useHouseholdStore()`. `TodayView.vue` goes from 238 to about 193 lines (VUE-1); the upload flow lives in `photos.js` for the follow-up to reuse.

### Step 5. `HistoryPhoto.vue` (R5, R6, R10)

- Props: `completion` (with `photo`). `householdId` from `useHouseholdStore().currentId`.
- Template: a root `<div ref="root">`; a `<button type="button">` of 56×56 px (VUE-6), `:aria-label="t('photo.open', { title })"`, `data-testid="photo-thumb"`, disabled until a URL exists, holding `<img :src="url" alt="">` (`object-fit: cover`, scoped CSS); a `v-dialog` (`max-width="720"`) with `<img :alt="t('photo.alt', { title })" data-testid="photo-full">` (`max-width: 100%`, `max-height: 80vh`, `object-fit: contain`) and a Close `v-btn` (`min-height="44"`).
- Loading: on mount, when `"IntersectionObserver" in window`, observe `root` and call `load()` on the first intersecting entry, then disconnect; without it (old browser, jsdom), `load()` at once. `load()` keeps a counter so a late answer from an older load is dropped, then `setUrl(URL.createObjectURL(blob))`. A failed load leaves the disabled placeholder (no retry; the next visit loads again).
- `setUrl(next)` revokes the current URL before keeping `next` (R10); `onBeforeUnmount` disconnects the observer and calls `setUrl(null)`.
- `watch(() => props.completion.photo?.uploadedAt, ...)` reloads when the row is reused with a newer photo after `history.load()` (only once the first load happened). `uploadedAt` is the API's JSON string: the watch compares strings, no `Date`.
- `// TODO(TD-completion-photo-ui-1): the ⋮ menu with Add photo, Replace and Remove (R7–R9) comes in history-photo-actions.`

### Step 6. `HistoryRow.vue`

Wrap the two text lines in a `flex-grow-1` div inside a `d-flex align-center ga-3` card; add `<HistoryPhoto v-if="completion.photo" :completion="completion" />` after them. Rows without `photo` render no photo component and send no request (R5).

### Step 7. Locales (R12)

`photo/ro.json` and `photo/en.json`, one top-level `photo` key: `add` ("Adaugă poză" / "Add photo"), `added` ("Poza a fost adăugată." / "Photo added."), `open` ("Arată poza: {title}" / "Show the photo: {title}"), `alt` ("Poza pentru {title}" / "Photo for {title}"), `close` ("Închide" / "Close"), `error.read` ("Fișierul nu a putut fi citit ca imagine." / "The file could not be read as an image."), `error.upload` ("Poza nu a putut fi salvată." / "The photo could not be saved.").

## Interfaces and data

- API: `GET .../chores/:choreId/completions/:completionId/photo` answers `Content-Type` from the Storage object's metadata instead of the Firestore copy. No other endpoint, body or status changes. `photoStore.read` returns `{ bytes, contentType }` or `null`.
- Web: `request`/`put` accept a `Blob` body (sent raw with `blob.type`); new `getBlob(path)`; new `photos.js`, `TodayNotice.vue`, `HistoryPhoto.vue`. No data model, configuration or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/photos-api.test.js` | after a PNG PUT, the record is set to `image/jpeg` directly in Firestore with the file's `completionRef(id).update(...)` (no new fake); GET answers `Content-Type: image/png` | R11 | new |
| T2 | `web/src/api/__tests__/http.spec.js` | `put` with a Blob sends it unchanged with `Content-Type` = its type and the Bearer token; `getBlob` resolves a Blob and turns a JSON 404 into `ApiError` | R2, R5 | new |
| T3 | `web/src/__tests__/photos.spec.js` | `fitWithin(4000, 3000)` → 1600×1200; `fitWithin(800, 600)` keeps 800×600 | R3 | new |
| T4 | `web/src/__tests__/photos.spec.js` | with `createImageBitmap`, `getContext` and `toBlob` stubbed: canvas 1600×1200, `toBlob(_, "image/jpeg", 0.8)`, `bitmap.close()` called; `uploadPhoto` sends one `put` to the photo path with the JPEG blob | R2, R3 | new |
| T5 | `web/src/__tests__/photos.spec.js` | `createImageBitmap` rejects → `shrinkPhoto` rejects and `photoFailure` gives `photo.error.read`; an `ApiError(413)` gives `photo.error.upload` with `errors.server` | R4 | new |
| T6 | `web/src/views/__tests__/TodayView.spec.js` (through the page, so `TodayNotice` is covered with its parent) | after Done the snackbar has Add photo next to Undo (Romanian text); after Skip it has none | R1, R12 | new |
| T7 | `web/src/views/__tests__/TodayView.spec.js` | Add photo (`pickImage`, `uploadPhoto` mocked, rest of `photos.js` real): `uploadPhoto("h1", completion, file)` once, success alert; a cancelled pick sends nothing | R2 | new |
| T8 | `web/src/views/__tests__/TodayView.spec.js` | `uploadPhoto` rejects with `ApiError(413)` → upload error with reason; with a plain `Error` → read error | R4 | new |
| T9 | `web/src/views/__tests__/HistoryView.spec.js` | `getBlob` mocked; `IntersectionObserver` stubbed with a fake that keeps its callback: no `getBlob` before the row intersects, then one for the photo path and the thumbnail's `src` is the blob URL; a row without `photo` causes no `getBlob` | R5 | new |
| T10 | `web/src/views/__tests__/HistoryView.spec.js` | tapping the thumbnail opens the dialog with the full image and Close (English texts) | R6, R12 | new |
| T11 | `web/src/views/__tests__/HistoryView.spec.js` | `URL.createObjectURL`/`revokeObjectURL` assigned `vi.fn` in the test (jsdom has neither), removed after; unmounting the view revokes the thumbnail's URL | R10 | new |
| — | all existing API and web suites; `TodayView.spec.js` Undo tests keep their `undo-snackbar` / `undo` test IDs and prove the move kept the behaviour | unchanged behaviour (TEST-7), locale key parity | all | existing |

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`, `npm --prefix api run lint && npm --prefix web run lint`, `npm --prefix web run build`.

Manual checks for task-testing (jsdom cannot decode or encode):

- Today, Chrome, a ≥ 3000 px phone photo with GPS EXIF: the stored object is `image/jpeg`, 1600 px on its longest side, `exiftool` shows no GPS/camera tags, portrait stays upright. A `.txt` renamed `.jpg`: read error, nothing sent.
- History: the thumbnail loads only when in view, opens full size; at 360 px wide the row stays on one line.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| `TODO(TD-completion-photo-ui-1)` in `HistoryPhoto.vue`: no ⋮ menu; History cannot add, replace or remove a photo (R7, R8, R9 deferred; a row without a photo has no menu at all). Today's Undo of the whole completion still removes its photo | budget: the menu, the remove confirmation and the store actions are about 70 more lines (user decision) | `history-photo-actions` |

## Size

- Counting as in chores-crud-ui: added and changed lines; lines moved verbatim from `TodayView.vue` count once, in `TodayNotice.vue`.
- Production code: about 340 changed lines in 10 files (`photos.js` ~80, `HistoryPhoto.vue` ~85, `TodayNotice.vue` ~100 (≈50 moved), `TodayView.vue` ~8, `http.js` ~20, `HistoryRow.vue` ~8, `db/photos.js` ~8, `routes/households.js` ~8, the two `photo` JSON files ~13 each); new runtime dependencies: none
- Increment budget: within 10 files and no dependency; about 13 % over "about 300" lines, because of the snackbar move that TD-today-room-checkoff-F1 asks for. The user chose the move and accepted the overage on 2026-12-10 (R7, R8, R9 already moved to `history-photo-actions`).

## Risks

- `download()` and `getMetadata()` are two reads: a PUT of another type between them can still mislabel one answer. The window is far smaller than the old one, the web app now sends only JPEG, and a reload fixes it; noted for task-doc-updates as the remaining part of KI-completion-photo-3.
- HEIC decodes only where the browser supports it (Safari yes, Chrome on Windows no): the read error shows (R4). A huge image (e.g. 50 MP) may fail in `createImageBitmap` on a phone: same error, no crash.
- Add photo closes the snackbar, so Undo is gone for that completion (History keeps it). The snackbar move could change Undo: the existing Undo tests run unchanged on the same test IDs.
- `pickImage` relies on the `cancel` event to clean up (Chrome 113+, Safari 16.4+, Firefox 91+); without it the hidden input stays until the next pick removes it.

## Changes since the previous version

- C1: the snackbar moves into `TodayNotice.vue` (new file 6, Step 4). `TodayView.vue` drops to ~193 lines; TD-today-room-checkoff-F1 closes for `TodayView.vue` only. C1's "≤ ~300" is not met: ~340 lines in 10 files (moved lines counted once, as in chores-crud-ui), accepted by the user on 2026-12-10.
- Suggestions: `uploadedAt` string comparison (Step 5); `completionRef(id).update(...)` in T1; the TD-completion-photo-1 closing note stays in Step 1.
