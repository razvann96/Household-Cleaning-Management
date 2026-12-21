---
task: today-notice-household-check
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Today's snackbar ignores a household change

## Summary

`TodayNotice` captures `household.currentId` when Undo or Add photo is tapped, uploads the photo to that captured household and emits a page alert only while the current household is still the captured one: the same check `TodayView.onRecord` does for Done (F3, D203). `TodayView`'s existing `currentId` watch also closes the snackbar, so its buttons cannot act for a household that was left. Closes TD-removed-member-redirect-F4 and KI-removed-member-redirect-1.

## Context

- `web/src/components/TodayNotice.vue`: `onUndo` emits `failureMessage("today.error.undo", …)` in its catch; `onAddPhoto` calls `uploadPhoto(household.currentId, …)` after the picker resolves (so a switch during the picker sends the photo to the new household) and emits `photo.added` or `photoFailure(error)`. Always mounted, so a late emit still arrives.
- `web/src/views/TodayView.vue`: `watch(() => household.currentId, …)` clears `message`; `onRecord` holds the reference pattern (capture before the await, compare in the catch). `snackbar` is the `v-model` of `TodayNotice`.
- `web/src/stores/plan.js`: `undo` / `undoAll` read `currentId` at call time (through `householdPath()`), before their first await, so the Undo request already goes to the household of the tap.
- `web/src/views/__tests__/TodayView.spec.js`: has the F3 Done test (a `post` mock that drops `h1` and throws 403) and the "a photo after recording" block (`recordDone`, `addPhoto`, `pickImage`/`uploadPhoto` mocked); a closed overlay stays in the DOM and is checked through `.v-overlay--active` (line ~925).
- Standards: VUE-1 (`<script setup>`), VUE-2 (state from the household store), TEST-3 (essential tests), TEST-5 (mocked API), TEST-6 (behaviour names), TEST-7.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/components/TodayNotice.vue` | modify | capture the household at tap; upload to it; emit an alert only for it (R1–R3, R5) |
| 2 | `web/src/views/TodayView.vue` | modify | the `currentId` watch also closes the snackbar (R4) |
| 3 | `web/src/views/__tests__/TodayView.spec.js` | modify | tests T1–T4 |

## Steps

### Step 1. `TodayNotice`: report only for the household of the tap

Add one helper that emits only while the household is unchanged, and use it for every alert emitted after an await. The `emit("message", null)` calls at the start of each handler stay direct (they run before any await).

```js
// A removal's 403 changes currentId inside the request, before the catch runs (F3); a switch can
// happen while the picker is open. An alert after that belongs to the household that was left.
function report(householdId, message) {
  if (household.currentId === householdId) {
    emit("message", message);
  }
}
```

- `onUndo`: `const householdId = household.currentId;` as the first line (before `open.value = false` and the await); the catch calls `report(householdId, failureMessage("today.error.undo", error))`.
- `onAddPhoto`: `const householdId = household.currentId;` next to `const { completion } = props.done;` (before `pickImage()`, keeping the picker call before any await); `uploadPhoto(householdId, completion, file)` (R3); success `report(householdId, { type: "success", key: "photo.added" })`, catch `report(householdId, photoFailure(error))` (R2).
- A cancelled pick still returns without a message. A pick resolved after a household change still uploads to the captured household (R3; the member chose the photo for that completion) and reports nothing (R2).
- Update the header comment: the snackbar reports through the page alert after it closed "unless the household changed".

### Step 2. `TodayView`: close the snackbar on a household change

In the existing watch on `household.currentId`, also set `snackbar.value = false` (R4). Update the comment above it: the message and the open snackbar belong to the household that was left; an alert of a request still running is skipped in `onRecord` and in `TodayNotice`.

```js
watch(
  () => household.currentId,
  () => {
    message.value = null;
    snackbar.value = false; // its Undo and Add photo act for the household that was left
  },
);
```

`done` is kept: the closed snackbar's text is not shown, and the next `showNotice` replaces it.

### Step 3. Tests

Add T1–T4 to `TodayView.spec.js` (table below), then run the commands.

- T1 (next to the F3 Done test): Done in `h1` with `householdIds = ["h2", "h1"]` set after mount; `del.mockImplementation` drops `h1` and throws `ApiError(403)`; tap Undo; expect `currentId` `h2` and `messageText(wrapper)` null.
- T2 (in "a photo after recording"): `recordDone()`; `pickImage` returns a promise the test resolves itself; tap Add photo; set `householdIds = ["h1", "h2"]` (current becomes `h2`); resolve the pick with `FILE`; `uploadPhoto` resolves; expect `uploadPhoto` called with `"h1"` and `messageText` null.
- T3 (same block): `uploadPhoto.mockImplementation` drops `h1` from `["h2", "h1"]` and throws `ApiError(403)`; tap Add photo; expect `messageText` null.
- T4: after a Done the snackbar is open; set `householdIds = ["h1", "h2"]`; `await flushPromises()`; `vi.waitFor` until `document.body.querySelector('.v-overlay--active [data-testid="undo"]')` is null.

## Interfaces and data

- UI: Today's snackbar closes when the current household changes; Undo and Add photo alerts are skipped when the household changed after the tap. No new text, no i18n keys.
- `TodayNotice` props, model and `message` event unchanged.
- No API, data model, configuration or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/views/__tests__/TodayView.spec.js` | an Undo 403 that removes the member (currentId changes inside the request) shows no Undo error | R1 | new |
| T2 | `web/src/views/__tests__/TodayView.spec.js` | a switch while the picker is open: the PUT goes to `h1`, "Photo added" is not shown | R2, R3 | new |
| T3 | `web/src/views/__tests__/TodayView.spec.js` | an upload 403 that removes the member shows no photo error | R2 | new |
| T4 | `web/src/views/__tests__/TodayView.spec.js` | the open snackbar closes when the current household changes | R4 | new |
| T5 | `web/src/views/__tests__/TodayView.spec.js` | "shows an error when Undo fails…", "…Undo error with the empty text…", "uploads the picked image… and says so", "shows the upload error with its reason…" still pass | R5 | existing |

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run` (test) and `npm --prefix api run lint && npm --prefix web run lint` (lint), both clean. The API is not touched, so the API part of test only needs to pass once.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

## Size

- Production code: about 15 changed lines in 2 files; new runtime dependencies: none
- Increment budget: fits

## Risks

- Closing the snackbar in the watch while an upload is pending: the component stays mounted (the key is on the inner `v-snackbar`), so the late `report` still runs and skips the alert; T2 covers it.
- The switch in T2/T4 relies on `currentId` falling back to the newest ID (as in the existing "drops a shown Done error…" test): set `householdIds` the same way, so the fallback is the store's, not the test's.

## Changes since the previous version

—
