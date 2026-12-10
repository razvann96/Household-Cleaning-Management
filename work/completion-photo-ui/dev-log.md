---
task: completion-photo-ui
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: completion-photo-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. API: the object's content type"

- Commit: `5c0ba32` fix(photos): label a photo with its stored object's content type
- Changes: `api/src/db/photos.js`: `read` downloads the bytes and reads the metadata together (`Promise.all`), returns `{ bytes, contentType }` or `null` on 404; `api/src/routes/households.js`: GET sends `photo.contentType` / `photo.bytes`, `validation/photos.js` import moved after `validation/households.js` (TD-completion-photo-F2), `TODO(TD-completion-photo-1)` replaced by a why-comment; `api/test/photos-api.test.js`: T1
- Decisions: none
- Tests: T1 — PUT a PNG, set `photo.contentType` to `image/jpeg` directly in Firestore, GET answers `image/png` (R11)
- Review focus: a 404 from either `download()` or `getMetadata()` reaches the same `catch`; the other promise's rejection is then unobserved but settled by `Promise.all`'s first rejection
- Deviation from the plan: none

## Increment 2: plan step "2. `http.js`: binary PUT and blob GET"

- Commit: `1d1e986` feat(web): send and fetch photo bytes through the API client
- Changes: `web/src/api/http.js`: private `send` (token, fetch, network error, error answer → `ApiError`) returns the ok response; `request` sends a `Blob` raw with its type, anything else as JSON; new `getBlob`; `web/src/api/__tests__/http.spec.js`: T2
- Decisions: `send` reads the body (`readJson`) only for an error answer, so a blob GET's bytes are left for `.blob()`; `init.body` is set only when there is a body, so the existing DELETE test (no `body` property) still holds
- Tests: T2 — `put` with a Blob sends the same object, `Content-Type: image/jpeg`, Bearer token; `getBlob` resolves a Blob of the answer's type, and a JSON 404 becomes `ApiError(404, "Photo not found")`
- Review focus: the existing `http.spec.js` tests are unchanged and pass (TEST-7)
- Deviation from the plan: none

## Increment 3: plan step "3. `web/src/photos.js`"

- Commit: `b29dad3` feat(web): shrink, pick, upload and load completion photos
- Changes: `web/src/photos.js`: `fitWithin`, `shrinkPhoto`, `pickImage`, `uploadPhoto`, `loadPhoto`, `photoFailure`, as in the plan; `web/src/__tests__/photos.spec.js`: T3–T5
- Decisions: `pickImage` sets `hidden` on the input and removes it in `finally` after the pick settles; the picker ID is `photo-picker`
- Tests: T3 — `fitWithin` 4000×3000 → 1600×1200, 800×600 unchanged; T4 — stubbed bitmap/context/`toBlob`: canvas 1600×1200, `drawImage` to that size, `toBlob(_, "image/jpeg", 0.8)`, `bitmap.close()` once, one `put` to the photo path with the JPEG blob, the PUT answer returned; T5 — a rejecting `createImageBitmap` rejects `shrinkPhoto`, `photoFailure` → `photo.error.read`; `ApiError(413)` → `photo.error.upload` with `errors.server`
- Review focus: `pickImage` must stay synchronous up to `input.click()` (user activation); `shrinkPhoto` always re-encodes (EXIF) and fills white before drawing
- Deviation from the plan: none

## Increment 4: plan step "7. Locales"

- Commit: `5a3af81` feat(web): add Romanian and English texts for completion photos
- Changes: `web/src/i18n/locales/photo/ro.json`, `en.json`: the `photo.*` keys of the plan
- Decisions: none
- Tests: existing `locales.spec.js` key parity passes
- Review focus: Romanian diacritics (ă, î, ș)
- Deviation from the plan: done before steps 4–6, since their tests read these texts; no other impact

## Increment 5: plan step "4. Today: `TodayNotice.vue` with Add photo"

- Commit: `9cc250a` feat(web): offer Add photo in the Today snackbar
- Changes: `web/src/components/TodayNotice.vue` (new, 113 lines): `notice`, `undoable`, `undoing`, `onUndo` and the `v-snackbar` moved from `TodayView.vue` with their comments; `photoable`, the `add-photo` button and `onAddPhoto` added; `web/src/views/TodayView.vue` (238 → 190 lines): renders `<TodayNotice v-model="snackbar" :done :notice-key @message>`, drops `locale`, `undoing`, `noticeOf`, `roomNotice`; `web/src/views/__tests__/TodayView.spec.js`: `@/photos.js` mocked (`pickImage`, `uploadPhoto` only), T6–T8
- Decisions: `onUndo` keeps the old order (clear message, close, undo); the `done` comment moved to the `done` prop, and TodayView's `message` comment lists `success` as a type
- Tests: T6 — after Done the snackbar has "Adaugă poză" next to Undo; after Skip none; T7 — Add photo uploads once with (`"h1"`, the POST's completion, the file) and shows "Poza a fost adăugată."; a cancelled pick (null) sends nothing and shows no alert; T8 — `ApiError(413)` → upload error with the server reason; a plain `Error` → read error. All existing Undo tests pass unchanged on `undo-snackbar` / `undo`
- Review focus: `onAddPhoto` reads `props.done` before `pickImage()` and calls it before any `await`; the snackbar `:key` stays on the inner `v-snackbar`, so the component outlives a new notice and its late `message` emit arrives
- Deviation from the plan: none

## Increment 6: plan steps "5. `HistoryPhoto.vue`" and "6. `HistoryRow.vue`"

- Commit: `78d1ec6` feat(web): show completion photos in History
- Changes: `web/src/components/HistoryPhoto.vue` (new): 56×56 thumbnail button, full-size `v-dialog` with Close, load on first intersection (or at once without `IntersectionObserver`), stale-load counter, `setUrl` revoking the old URL, `uploadedAt` watch, `TODO(TD-completion-photo-ui-1)`; `web/src/components/HistoryRow.vue`: `d-flex align-center ga-3` card, text in a `flex-grow-1` div, `HistoryPhoto` when `completion.photo`; `web/src/views/__tests__/HistoryView.spec.js`: `getBlob` mocked, mount attached to `document.body` with a locale parameter, T9–T11
- Decisions: `onBeforeUnmount` also bumps the load counter so a load still running keeps no URL; the thumbnail is a plain `<button>` with scoped CSS (`surface-variant` background while loading); the tests assign `window.IntersectionObserver` and `URL.createObjectURL`/`revokeObjectURL` directly and delete them after, because `vi.unstubAllGlobals()` would also remove `vitest.setup.js`'s `ResizeObserver` / `visualViewport` stubs
- Tests: T9 — no `getBlob` before the row intersects; then one call for `/households/h1/chores/a/completions/a/photo` and the `img` `src` is the blob URL; the row without `photo` renders no thumbnail; T10 — in English, the thumbnail's label names the chore, a tap opens the dialog with the full image (`src`, `alt`) and Close; T11 — unmounting revokes the blob URL once
- Review focus: blob URL lifecycle (`setUrl`, unmount during a load); the observer is disconnected after the first intersection and on unmount
- Deviation from the plan: (1) steps 5 and 6 share one commit, because the thumbnail is only testable through its row; (2) `HistoryPhoto.vue` is 141 lines instead of ~85: ~40 lines of scoped CSS (thumbnail, full image), the dialog template as Prettier lays it out, and the why-comments. Impact: the task is over its accepted size (see Size below); the user decides

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 235 passed, 0 failed |
| test: `npm --prefix web run test:unit -- --run` | 321 passed, 0 failed (44 files) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built |

Size: `git diff --stat 99c7206` over production files: 10 files, 414 insertions, 80 deletions. By the plan's rule (moved lines counted once, in `TodayNotice.vue`) about 414 changed lines, against ~340 planned and accepted on 2026-12-10; about 38 % over "about 300". Main driver: `HistoryPhoto.vue` (141 instead of ~85). Pending the user's decision: accept, or trim `HistoryPhoto.vue`.

## Notes for testing

- Start the emulators, the API and the web app (`AGENTS.md`, start). Record a chore as Done, Partly done or Did it yesterday on Today: the snackbar shows Add photo; Skip, Postpone and a room check-off do not.
- jsdom cannot decode or encode images: the plan's manual checks are needed — a ≥ 3000 px phone photo with GPS EXIF (stored object `image/jpeg`, 1600 px on the longest side, no GPS/camera tags with `exiftool`, portrait upright) and a `.txt` renamed `.jpg` (read error, no PUT).
- History: a row with a photo shows a 56 px thumbnail, loaded only when scrolled into view (watch the network tab); a tap opens it full size; at 360 px wide the row stays on one line.
- History cannot add, replace or remove a photo yet (TD-completion-photo-ui-1).
