---
task: history-photo-actions
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: history-photo-actions

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `photos.js`"

- Commit: `17ab657` feat(history-photo-actions): add removePhoto and canHavePhoto
- Changes: `web/src/photos.js`: imports `del`; adds `removePhoto` (DELETE on `photoPath`) and the `canHavePhoto` predicate with `PHOTO_STATUSES = ["done", "partial"]`
- Decisions: none
- Tests: covered through the view in increment 3 (T1, T5); the module is not mocked there, so `del` is asserted directly
- Review focus: `canHavePhoto` keeps a menu on a skipped row that already has a photo (R1)
- Deviation from the plan: none

## Increment 2: plan step "2. History store `setPhoto`"

- Commit: `151769e` feat(history-photo-actions): add setPhoto to the history store
- Changes: `web/src/stores/history.js`: `setPhoto(completionId, photo)` maps to a new array with a new object for the matching ID; returned from the store
- Decisions: none
- Tests: through T3–T6 (the row's thumbnail appears, reloads or goes away)
- Review focus: immutability (JS-8, VUE-2): the `uploadedAt` watch in `HistoryPhoto` and the row's `v-if` depend on a new object
- Deviation from the plan: none

## Increment 3: plan steps "3. `HistoryPhotoMenu.vue`", "4. `HistoryRow.vue`", "6. `HistoryView.vue` snackbar", "7. Locales"

- Commit: `ad4b83e` feat(history-photo-actions): add, replace and remove a photo from History
- Changes:
  - `web/src/components/HistoryPhotoMenu.vue`: new; the 44 px ⋮ (`v-menu`), Add photo or Replace and Remove, the Remove dialog with Cancel focused on `after-enter`, `onPick` and `onRemove`; emits `message`
  - `web/src/components/HistoryRow.vue`: declares `message`, shows `HistoryPhotoMenu` when `canHavePhoto(completion)`, updated comment
  - `web/src/views/HistoryView.vue`: `notice`, `noticeOpen`, `noticeKey`, `show()`; `@message="show"` on rows; one `v-snackbar` (6 s, error colour) after the state chain
  - `web/src/i18n/locales/photo/{en,ro}.json`: the 7 keys of the plan
  - `web/src/views/__tests__/HistoryView.spec.js`: `del` mocked, `photos.js` partly mocked (`pickImage`, `uploadPhoto`), new `describe("photo actions")`
- Decisions:
  - The imports the snippet left implicit are explicit (`failureMessage`, `ApiError`, `UI_ICONS`, both stores), as the critique suggested.
  - The component has two roots (`v-menu` and `v-dialog`); it declares its only emit, so nothing falls through.
  - The Remove button in the dialog has no `:loading`: the dialog closes before the request, and the ⋮ shows `busy` instead (as the plan says).
- Tests:
  - T1: done without photo, skipped without photo, skipped with photo → ⋮ on the first and third only (R1)
  - T2: English `aria-label` "Photo actions: Chore b"; the menu items of each row, scoped per `VMenu` (R2, R8)
  - T3: Add photo → one `uploadPhoto("h1", completion b, file)`, snackbar "Photo added." (ro), a second thumbnail that loads b's path once in view (R3, R7)
  - T4: Replace with a newer `uploadedAt` → `getBlob` twice, `revokeObjectURL("blob:1")`, img src `blob:2`; `createObjectURL` set per test with `mockReturnValueOnce`, as the critique suggested (R4)
  - T5: Remove → ro dialog title; Cancel sends no `del`; confirm → one `del(PHOTO_PATH)`, no thumbnail, snackbar "Photo removed." (R5, R7, R8)
  - T6: `del` rejects with 500 → snackbar with `photo.error.remove` and `errors.server`; thumbnail stays (R6)
  - T7 (new, for the deviation below): `del` rejects with 404 → thumbnail gone, snackbar "Photo removed."
- Review focus:
  - `onPick` calls `pickImage()` before any `await` (user activation); reads `props.completion` at tap time.
  - `onRemove`'s 404 branch (deviation below).
  - The snackbar sits after the whole `v-if` chain, so a `load()` state change does not unmount it.
- Deviation from the plan: a DELETE that answers 404 is treated as a removal (`setPhoto(null)`, "Photo removed.") instead of an error that leaves a thumbnail that can no longer load. Why: the critique's first suggestion, applied at the user's request; it matches the chores store, which treats a 404 on delete as deleted. Impact: R6 still holds for every other failure (T6); the plan's "stale thumbnail" risk is gone; one extra test (T7).
- Note: steps 3, 4, 6 and 7 share one commit because the menu needs the locales, the row and the page snackbar before its tests can run (GIT-3: the tests pass after every commit).

## Increment 4: plan step "5. `HistoryPhoto.vue`"

- Commit: `80409e6` chore(history-photo-actions): remove the TD-completion-photo-ui-1 marker
- Changes: `web/src/components/HistoryPhoto.vue`: the `TODO(TD-completion-photo-ui-1)` line is deleted; no code change
- Decisions: none
- Tests: existing `HistoryView.spec.js` photo tests (viewer unchanged, R8)
- Review focus: none
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | api 235 passed, 0 failed; web 328 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | succeeded |

Size: 213 changed lines of production code in 8 files; no new dependency.

## Notes for testing

- Start the emulators, the API and the web app (`AGENTS.md`, start); sign in and record a few chores on Today (Done, Partly, Skip), then open History.
- A done or partly done row, or any row with a photo, has a ⋮ at the right; a skipped row without a photo has none.
- Check at 360 px that the ⋮ and the menu items are 44 px, and on a real phone that Add photo / Replace opens the camera or file picker from the menu item.
- To see the 404 path: open History in two tabs, remove the photo in one, then Remove in the other: the row should lose its thumbnail and show "Photo removed.".
