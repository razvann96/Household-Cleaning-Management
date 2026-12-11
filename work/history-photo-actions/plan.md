---
task: history-photo-actions
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Photo actions in History

## Summary

A History row gets a 44 px ⋮ menu, `HistoryPhotoMenu.vue`, when its completion is done or partly done, or already has a photo. The menu offers Add photo, or Replace and Remove. Add and Replace reuse `pickImage` and `uploadPhoto`, then put the PUT's `photo` into the history store, so `HistoryPhoto` reloads and revokes the old URL. Remove confirms, then sends `DELETE .../photo` through a new `removePhoto` and clears the store's `photo`. Outcomes go to one page snackbar in `HistoryView.vue`. This closes TD-completion-photo-ui-1. There is no API change.

## Context

- `web/src/components/HistoryRow.vue`: `<li>` card that shows `HistoryPhoto` only when the completion has `photo`.
- `web/src/components/HistoryPhoto.vue`: a watch on `photo.uploadedAt` reloads the thumbnail when `loads > 0`, and `setUrl` revokes the old blob URL. Unmounting also revokes. It holds the `TODO(TD-completion-photo-ui-1)` line.
- `web/src/components/TodayNotice.vue`: the model for the pick handler. It reads the completion at tap time and calls `pickImage()` before any `await`. It also shows the `:key` remount that restarts a snackbar's timer.
- `web/src/components/ChoreRow.vue`: the model for the ⋮ menu (`v-menu`, a 44 × 44 `v-btn` with `UI_ICONS.menu` and a labelled `aria-label`, and `v-list-item` rows with `min-height="44"`).
- `web/src/components/ChoreDeleteDialog.vue`: the model for the confirmation. Cancel comes first and is focused on `after-enter` (D92).
- `web/src/photos.js`: `photoPath`, `uploadPhoto` (resolves with the updated completion) and `photoFailure`.
- `web/src/api/http.js`: `del`, which resolves to `null` on a 204.
- `api/src/routes/households.js:779–841`: the PUT answers the completion with `photo.uploadedAt` as an ISO string. The DELETE answers 204, or 404 `Photo not found` when there is no photo.
- `web/src/stores/history.js`: `completions` is a ref. The `days` computed groups it and is rebuilt when the array changes.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/photos.js` | modify | `removePhoto(householdId, completion)`, plus `canHavePhoto(completion)` for the R1 rule |
| 2 | `web/src/stores/history.js` | modify | `setPhoto(completionId, photo)` action |
| 3 | `web/src/components/HistoryPhotoMenu.vue` | create | the ⋮ menu, the remove confirmation and the pick, upload and remove handlers; emits `message` |
| 4 | `web/src/components/HistoryRow.vue` | modify | shows the menu when `canHavePhoto` is true and passes on `message` |
| 5 | `web/src/components/HistoryPhoto.vue` | modify | remove the `TODO(TD-completion-photo-ui-1)` line |
| 6 | `web/src/views/HistoryView.vue` | modify | the page snackbar |
| 7 | `web/src/i18n/locales/photo/en.json` | modify | new keys |
| 8 | `web/src/i18n/locales/photo/ro.json` | modify | the same keys, in Romanian |
| 9 | `web/src/views/__tests__/HistoryView.spec.js` | modify | tests T1–T6 |

## Steps

### Step 1. `photos.js`

- Import `del` next to `getBlob` and `put`.
- `export const removePhoto = (householdId, completion) => del(photoPath(householdId, completion));` resolves with `null` on a 204.
- Add a pure predicate for R1. It is kept apart from Today's `PHOTO_ACTIONS`, which are actions, not statuses:

```javascript
// A photo belongs to a completion that was done (R1 of completion-photo-ui); one that already has
// a photo keeps its menu, so it can still be replaced or removed.
const PHOTO_STATUSES = ["done", "partial"];
export const canHavePhoto = (completion) =>
  Boolean(completion.photo) || PHOTO_STATUSES.includes(completion.status);
```

### Step 2. History store `setPhoto`

The action builds a new array with a new object for that completion (JS-8, VUE-2), so `days` and the row's `completion` prop change. `null` clears the photo: the row's `v-if` and the `uploadedAt` watch both accept it.

```javascript
// After a photo change from History (R4, R5). A completion no longer listed (a reload in between) is left alone.
function setPhoto(completionId, photo) {
  completions.value = completions.value.map((completion) =>
    completion.id === completionId ? { ...completion, photo } : completion,
  );
}
```

Return it from the store.

### Step 3. `HistoryPhotoMenu.vue`

- Prop: `completion` (required). Emits `message` with `{ type, key, reason? }`.
- State: `busy` (a request is running), `confirming` (whether the dialog is open) and `cancelButton` (a ref).
- Activator: a `v-btn` like ChoreRow's, with `:icon="UI_ICONS.menu"`, `width="44"`, `height="44"`, `variant="text"`, `:aria-label="t('photo.actions', { title })"`, `:disabled="busy"`, `:loading="busy"` and `data-testid="photo-actions"`.
- List (`min-height="44"`, with no new icons):
  - without `completion.photo`: Add photo (`photo.add`, `photo-add`) → `onPick`;
  - with a photo: Replace (`photo.replace`, `photo-replace`) → `onPick`, and Remove (`photo.remove`, `photo-remove`) → `confirming = true`.
- Dialog: a `v-dialog v-model="confirming" max-width="480"` with `@after-enter="cancelButton?.$el.focus()"`. The title is `photo.removeTitle` with the title. The actions are Cancel (`photo.cancel`, `photo-remove-cancel`), which closes, and Remove (`color="error"`, `photo.remove`, `photo-remove-confirm`) → `onRemove`. Both buttons are 44 px high.
- The handlers are in the snippet below. The picker opens in the click handler of the menu item. Each handler starts with `const { completion } = props;` so it reads the row at tap time.

```javascript
async function onPick() {
  const { completion } = props;
  const file = await pickImage(); // called before the first await, in the tap (user activation)
  if (!file) {
    return; // cancelled: nothing sent
  }
  busy.value = true;
  try {
    const updated = await uploadPhoto(household.currentId, completion, file);
    history.setPhoto(completion.id, updated.photo); // the thumbnail reloads on uploadedAt (R4)
    emit("message", { type: "success", key: "photo.added" });
  } catch (error) {
    emit("message", photoFailure(error)); // the row stays as it was (R6)
  } finally {
    busy.value = false;
  }
}

// The dialog closes first, so a failure shows in the page snackbar (R6, R7).
async function onRemove() {
  const { completion } = props;
  confirming.value = false;
  busy.value = true;
  try {
    await removePhoto(household.currentId, completion);
    history.setPhoto(completion.id, null);
    emit("message", { type: "success", key: "photo.removed" });
  } catch (error) {
    emit("message", failureMessage("photo.error.remove", error));
  } finally {
    busy.value = false;
  }
}
```

Replace shows the same "Photo added." as Add. R3 names that one text for every chosen image, so no third success text is added.

### Step 4. `HistoryRow.vue`

- `const emit = defineEmits(["message"]);`
- After `HistoryPhoto`: `<HistoryPhotoMenu v-if="canHavePhoto(completion)" :completion="completion" @message="emit('message', $event)" />`.
- Update the comment on the `HistoryPhoto` line. The row is no longer read-only.

### Step 5. `HistoryPhoto.vue`

Delete the `TODO(TD-completion-photo-ui-1)` line and leave the code as it is. The Close-only dialog stays a viewer (R8).

### Step 6. `HistoryView.vue` snackbar

- State: `notice` (`{ type, key, reason? }` or `null`), `noticeOpen` and `noticeKey`.
- `function show(message) { notice.value = message; noticeKey.value += 1; noticeOpen.value = true; }`
- `HistoryRow` gets `@message="show"`.
- Inside `BasePage`, after the whole `v-if`/`v-else` chain so a state change cannot unmount it: `<v-snackbar :key="noticeKey" v-model="noticeOpen" :timeout="6000" :color="notice?.type === 'error' ? 'error' : undefined" data-testid="history-snackbar">`. Its text is `{{ notice && t(notice.key) }} {{ notice?.reason && t(notice.reason) }}`, rendered as in `TodayView`.

### Step 7. Locales (VUE-5)

| Key | en | ro |
| --- | --- | --- |
| `photo.actions` | Photo actions: {title} | Acțiuni pentru poză: {title} |
| `photo.replace` | Replace photo | Înlocuiește poza |
| `photo.remove` | Remove photo | Șterge poza |
| `photo.removeTitle` | Remove the photo of {title}? | Ștergi poza pentru {title}? |
| `photo.cancel` | Cancel | Anulează |
| `photo.removed` | Photo removed. | Poza a fost ștearsă. |
| `photo.error.remove` | The photo could not be removed. | Poza nu a putut fi ștearsă. |

## Interfaces and data

- UI, on the History page:
  - Each eligible row has a ⋮ menu: Add photo when the completion has no photo; Replace photo and Remove photo when it has one.
  - Remove opens a confirmation with Cancel and Remove.
  - The page has one snackbar with a 6 s timeout.
- `photos.js`: new `removePhoto(householdId, completion) → Promise<null>` and `canHavePhoto(completion) → boolean`.
- History store: new `setPhoto(completionId, photo | null)`.
- API, data model, configuration and dependencies: no change.

## Tests

The tests go in a new `describe("photo actions")` inside the existing `describe("a completion photo")`, which reuses `FakeObserver`, `intoView` and the URL stubs.

Mocks:

- `http.js`: add `del: vi.fn()`.
- `photos.js`: mock it partially, as `TodayView.spec.js:38` does. Mock only `pickImage` and `uploadPhoto`, and keep `loadPhoto`, `removePhoto` and `canHavePhoto` real, so the tests assert on `getBlob` and `del`.

Menu items, the dialog and the snackbar are teleported, so query them in `document.body`, as `TodayView.spec.js` does with `inBody`, and wait with `vi.waitFor`.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `HistoryView.spec.js` | rows done without photo, skipped without photo and skipped with photo: ⋮ is shown on the first and the third, not on the second | R1 | new |
| T2 | `HistoryView.spec.js` | in English: the ⋮ `aria-label` is "Photo actions: Chore b"; a row without a photo has only Add photo, and a row with a photo has only Replace photo and Remove photo | R2, R8 | new |
| T3 | `HistoryView.spec.js` | Add photo: the mocked `pickImage` gives a file and `uploadPhoto` answers `{ photo }`; one `uploadPhoto` call with `("h1", completion b, file)`; the snackbar has `ro.photo.added`; after `intoView()` the row has a thumbnail | R3, R7 | new |
| T4 | `HistoryView.spec.js` | Replace: `createObjectURL` returns `blob:1`, then `blob:2`; after `intoView()`, Replace answers a newer `uploadedAt`; `getBlob` is called twice, `revokeObjectURL` with `blob:1`, and the img src is `blob:2` | R4 | new |
| T5 | `HistoryView.spec.js` | in Romanian: Remove opens the dialog with the `ro` title, and Cancel sends no `del`; Remove, then confirm, sends one `del` with the photo path; the thumbnail is gone and the snackbar has `ro.photo.removed` | R5, R7, R8 | new |
| T6 | `HistoryView.spec.js` | `del` rejects with `new ApiError(500, "x")`: the snackbar has `ro.photo.error.remove` and the server reason, and the thumbnail stays | R6 | new |
| — | `i18n/__tests__/locales.spec.js` | the same keys in ro and en | R8 | existing |
| — | `HistoryView.spec.js`, `photos.spec.js`, `stores/__tests__/history.spec.js`, `TodayView.spec.js` | unchanged behaviour | — | existing |

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run` (test), `npm --prefix api run lint && npm --prefix web run lint` (lint) and `npm --prefix web run build` (build). All three must pass with no lint report. Check by hand in task-testing, at 360 px: the ⋮ and the menu items are 44 px, and the real picker opens from the menu item on a phone.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

TD-completion-photo-ui-1 is resolved. Its `TODO` line goes in Step 5, and task-doc-updates records the closure.

## Size

- Production code: about 160 changed lines in 8 files:
  - `HistoryPhotoMenu.vue`: about 100;
  - `HistoryView.vue`: about 15;
  - locales: about 16;
  - store, `photos.js`, `HistoryRow.vue` and `HistoryPhoto.vue`: about 30 together.
- New runtime dependencies: none.
- Increment budget: fits.

## Risks

- **Picker activation:** the `v-list-item` click closes the menu in the same event, so `pickImage()` still runs in the tap. Mitigation: `pickImage()` is called before the first await, and task-testing checks it on a real phone.
- **Stale thumbnail:** another member removed the photo, so the DELETE answers 404. The thumbnail stays and the snackbar shows "not found" (R6 as written); a reload clears it. Mitigation: this is accepted; if needed, task-doc-updates adds it to `KNOWN_ISSUES.md`.
- **Reload during a request:** a reload while an upload or a removal runs means `setPhoto` maps by ID, so a row no longer listed is left alone, and the reload shows the server's state.

## Changes since the previous version

—
