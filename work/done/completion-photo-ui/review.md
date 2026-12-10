---
task: completion-photo-ui
artifact: review
round: 1
plan_version: 2
reviewed_commit: cc89694    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: completion-photo-ui, round 1

## Reviewed

- `git diff main...cc89694`: 20 files, +1210 / -85 lines (production: 10 files, as planned)
- build: built (`web`); test: API 235 passed, 0 failed; web 321 passed, 0 failed (44 files); lint: no problems (API and web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `5c0ba32` | 1. API: the object's content type | conforms; `Promise.all` handles both rejections, a 404 from either is `null`; TD-F2 import order fixed; TODO replaced by a why-comment; T1 sets the Firestore copy to `image/jpeg` and expects `image/png` |
| 2 | `1d1e986` | 2. `http.js`: binary PUT and blob GET | conforms; the token, network and error paths stay in one `send` (VUE-3, SEC-3); error bodies are read only on failure, so the blob is intact; existing tests unchanged (TEST-7) |
| 3 | `b29dad3` | 3. `web/src/photos.js` | conforms; `pickImage` is synchronous up to `input.click()`; `shrinkPhoto` always re-encodes, fills white and closes the bitmap in `finally`; `fitWithin` is pure (JS-8) |
| 4 | `5a3af81` | 7. Locales | conforms; ro/en key parity; diacritics correct. Its earlier position in the order is justified in the dev log |
| 5 | `9cc250a` | 4. Today: `TodayNotice.vue` | conforms; the move keeps its behaviour and the comments (critique suggestion); the inner snackbar holds `:key`; `PHOTO_ACTIONS` match `planActions.js` action names; room answers have no `action`; `TodayView.vue` is 190 lines (VUE-1) |
| 6 | `78d1ec6` | 5. `HistoryPhoto.vue`, 6. `HistoryRow.vue` | conforms; the steps share one commit, which the dev log justifies; `setUrl` revokes the old URL before keeping the next; unmount bumps the load counter and disconnects the observer; 56 px thumbnail, 44 px Close (VUE-6); `TODO(TD-completion-photo-ui-1)` present |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| — | — | — | none | — | — |

Checked without a finding:

- Security: the bytes go only through the API with the Bearer token (SEC-3, VUE-8); no `fetch` outside `http.js`; GET still sends `Cache-Control: private`; the type it sends was validated on PUT (SEC-9).
- Edge cases: an Undo during an upload gets 404 and shows the upload error; a cancelled pick sends nothing; a second pick removes the earlier input; a stale History load is dropped; a reused row reloads on a new `uploadedAt`.
- Size: about 414 changed production lines (~38 % over "about 300"). The user accepted this on 2026-12-10, and the dev log records it, with `HistoryPhoto.vue` as the main cause.
- No debug output, dead code or unused exports (`MAX_SIDE` and `JPEG_QUALITY` are named constants).

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (`TD-completion-photo-ui-1`)
- Accepted as debt in this review: none

## Decision

approved: continue with task-testing. The plan's manual checks (EXIF and GPS removal, orientation, a `.txt` file renamed `.jpg`, loading on view, a 360 px layout) remain for task-testing, because jsdom cannot decode images.
