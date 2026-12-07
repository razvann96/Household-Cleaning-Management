---
task: chore-delete-ui
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Delete a chore from its row

## Summary

Each chore row gets one ⋮ menu button with Edit and Delete, in place of its Edit button, following the appliance-chip menu (D89). Delete opens a new `ChoreDeleteDialog`, modelled on `ApplianceDeleteDialog` (D92), with Cancel focused. Confirming calls a new `chores.remove(id)`. It sends `DELETE .../chores/:choreId`, treats a 404 as deleted, then drops the row and lowers the room's `choreCount` by 1. Any other failure leaves both stores unchanged and shows one translated error. The change is web only.

## Context

- `web/src/components/ChoreRow.vue`: the row has a text Edit button (`edit-chore`, `rooms.chore.editLabel`) and emits `edit`.
- `web/src/components/RoomChores.vue`: owns the chore list and `ChoreFormDialog` (always mounted), so it also hosts the new dialog. `RoomView.vue` is already past VUE-1 (TD-appliance-delete-ui-F1) and stays untouched.
- `web/src/components/ApplianceDeleteDialog.vue`: the pattern to follow: `errorKey`, a `pending` guard, `@after-enter` → focus Cancel, `close()`, `BaseState` error.
- `web/src/views/RoomView.vue:122`: the `v-menu` pattern with `#activator="{ props }"` and 44 px `v-list-item`s.
- `web/src/stores/chores.js`: `create` calls `useRoomsStore().countChores(roomId, 1)` lazily (the two stores import each other); `remove` mirrors it with `-1`.
- `web/src/api/http.js`: `del(path)` resolves `null` on 204 and rejects with `ApiError` (`status` 0 for a network failure).
- No icon font or icon set (`AppNavigation.vue` draws inline SVG), so the menu button shows a text glyph.
- `web/src/i18n/__tests__/locales.spec.js` checks that `ro` and `en` have the same keys (VUE-5).
- New texts have no counts, so TD-rooms-chores-views-F2 (Romanian plurals) does not grow.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/stores/chores.js` | modify | `remove(id)`: DELETE, 404 counts as deleted, drop the row, count −1 |
| 2 | `web/src/components/ChoreDeleteDialog.vue` | create | confirmation dialog: names the chore, says that the history stays, Cancel focused, one error |
| 3 | `web/src/components/ChoreRow.vue` | modify | the Edit button becomes a ⋮ `v-menu` with Edit and Delete; emits `edit` and `delete` |
| 4 | `web/src/components/RoomChores.vue` | modify | opens the delete dialog for the chosen chore |
| 5 | `web/src/i18n/locales/rooms/en.json` | modify | `chore.actionsLabel`, `chore.delete.*`; remove the unused `chore.editLabel` |
| 6 | `web/src/i18n/locales/rooms/ro.json` | modify | same keys in Romanian |
| 7 | `web/src/stores/__tests__/chores.spec.js` | modify | T1, T2 |
| 8 | `web/src/views/__tests__/RoomView.spec.js` | modify | T3–T6; the edit tests open the menu first |

## Steps

### Step 1. Store: `remove(id)`

Add it after `update` in `stores/chores.js`, import `del` and return `remove`. The room is read from the stored chore before the request (scope constraint). Only a 404 passes, and nothing changes before the request succeeds (R5). The count drops only when the chore was still in the list, so a double delete cannot count twice.

```js
// A 404 means the chore is already gone: it counts as deleted (R4). Any other failure
// rejects with the ApiError and changes nothing (R5). Completions stay in the API (D61).
async function remove(id) {
  const roomId = chores.value.find((chore) => chore.id === id)?.room?.id;
  try {
    await del(`${choresPath()}/${id}`);
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) {
      throw error;
    }
  }
  chores.value = chores.value.filter((chore) => chore.id !== id);
  if (roomId) {
    useRoomsStore().countChores(roomId, -1); // the Rooms card (R3)
  }
}
```

### Step 2. `ChoreDeleteDialog.vue`

Copy the structure of `ApplianceDeleteDialog.vue` and drop the count, the cascade, the 409 branch and the chores reload.

- Props: `modelValue: Boolean` (required) and `chore: Object` (default `null` until a Delete is chosen). Emits `update:modelValue`.
- State: `errorKey`, `pending` and `cancelButton`. A `watch` on `modelValue` clears `errorKey` on open. `close()` and `focusCancel()` work as in the model (`@after-enter`).
- `confirm()`: return if `pending` is set (one request at a time, R5). Otherwise set `pending` and clear `errorKey`. Then `try { await chores.remove(props.chore.id); close(); } catch { errorKey.value = "rooms.chore.delete.error"; } finally { pending.value = false; }`. The 404 is handled in the store.
- Template: a `v-dialog` with `max-width="480"`, then a `v-card` titled `t("rooms.chore.delete.title", { title: chore?.title ?? "" })`. Under it go a `<p data-testid="chore-delete-message">` with `rooms.chore.delete.message` and a `BaseState` error.
- Actions (`class="flex-wrap"`): Cancel (`ref="cancelButton"`, `rooms.delete.cancel`, `min-height="44"`), then Confirm (`color="error"`, `:loading="pending"`, `data-testid="confirm-chore-delete"`, `rooms.chore.delete.confirm`).
- Expected size: about 70 lines.

### Step 3. `ChoreRow.vue`: the actions menu

- `defineEmits(["edit", "delete"])`.
- Replace the Edit `v-btn` with a `v-menu`, as at `RoomView.vue:122`. Its activator is a `v-btn` with `v-bind="menu"`, `icon` and `variant="text"`. `width="44" height="44"` gives a 44 × 44 target (VUE-6). It also gets `:aria-label="t('rooms.chore.actionsLabel', { title: chore.title })"` and `data-testid="chore-actions"`. The glyph sits in `<span aria-hidden="true">⋮</span>`: a symbol, not text, so its meaning comes from the label (VUE-5).
- The `v-list` has two `v-list-item`s with `min-height="44"`:
  - `data-testid="edit-chore"`: `rooms.chore.edit`, `@click="emit('edit')"`;
  - `data-testid="delete-chore"`: `rooms.actions.delete`, `@click="emit('delete')"`.
- The `v-spacer` keeps the button at the end of the first line. At 360 px the title wraps before the button (`flex-wrap` already there).

### Step 4. `RoomChores.vue`

- Import `ChoreDeleteDialog`. Add `deleteOpen = ref(false)` and `toDelete = ref(null)`: its own ref, not `selected`, so `ChoreFormDialog`'s prop does not change. Add `openDelete(chore)`, which sets both.
- `ChoreRow` gets `@delete="openDelete(chore)"`.
- Mount `<ChoreDeleteDialog v-model="deleteOpen" :chore="toDelete" />` next to `ChoreFormDialog`, outside the `v-if` list, so it stays mounted when the last row goes. `toDelete` is not cleared on close, so the title stays during the leave transition.
- Update the comment: a chore save or delete never reloads the chores store.

### Step 5. Texts (`rooms/{en,ro}.json`, under `rooms.chore`)

| Key | en | ro |
| --- | --- | --- |
| `actionsLabel` | Actions for {title} | Acțiuni pentru {title} |
| `delete.title` | Delete {title}? | Ștergi {title}? |
| `delete.message` | The chore will be deleted. Its history of completions stays. | Treaba va fi ștearsă. Istoricul ei de realizări rămâne. |
| `delete.confirm` | Delete chore | Șterge treaba |
| `delete.error` | The chore could not be deleted. Try again later. | Treaba nu a putut fi ștearsă. Încearcă din nou mai târziu. |

Remove `chore.editLabel` from both files; `ChoreRow.vue` is its only user. Keep `chore.edit` (the menu item). Reuse `actions.delete` and `delete.cancel`.

### Step 6. Tests

1. In `chores.spec.js`, add `del: vi.fn()` to the `vi.mock` factory and to the import, then write T1 and T2.
2. In `RoomView.spec.js`, under `describe("chores")`, add the helper `openMenu(wrapper, action)`. It triggers a click on the first `[data-testid="chore-actions"]`, waits with `flushPromises`, clicks `inBody(`[data-testid="${action}-chore"]`)` and waits again.
3. Replace the four `wrapper.get('[data-testid="edit-chore"]')` clicks (lines 330, 344, 361, 401) with `openMenu(wrapper, "edit")`. The second edit at line 344 reopens the menu.
4. Every test acts on the first row only. `inBody` takes the first match, which is then that row's menu even if a closed menu's content stays in the DOM.
5. Add T3–T6, then run the commands.

## Interfaces and data

- UI, Room page: each chore row has a ⋮ button labelled "Actions for {title}". Its menu holds Edit (the dialog as before) and Delete. Delete opens a confirmation titled "Delete {title}?", which says that the history stays, with Cancel focused and the action "Delete chore".
- Store: `useChoresStore().remove(id): Promise<void>`. It resolves on 204 or 404 and rejects with the `ApiError` otherwise. `editLabel` is removed from both locale files.
- API, data model, configuration: unchanged. New dependencies: none.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `stores/__tests__/chores.spec.js` | `remove` on 204 sends `DELETE /households/h1/chores/c1`, drops c1 and lowers room a's count from 2 to 1. Run again with `del` rejecting `ApiError(404)`, it drops c2 and lowers the count to 0 | R3, R4 | new |
| T2 | `stores/__tests__/chores.spec.js` | `remove` with `del` rejecting `ApiError(500)` rejects; the chores and the count are unchanged | R5 | new |
| T3 | `views/__tests__/RoomView.spec.js` | the first row's ⋮ has the label `Actions for Defrost it all`; the menu shows `en.rooms.chore.edit` and `en.rooms.actions.delete` | R1, R6 | new |
| T4 | `views/__tests__/RoomView.spec.js` | 3 chores, `choreCount: 3`. Delete shows "Delete Defrost it all?" and the history text; Cancel closes with no `del`. Delete again, then confirm: one `del` to `.../chores/c1`, the dialog closes, 2 rows remain without "Defrost it all", `roomById("a").choreCount` is 2 and `get` was called 3 times | R2, R3 | new |
| T5 | `views/__tests__/RoomView.spec.js` | `del` rejects `ApiError(404)`: the dialog closes, the row goes and the count drops by 1 | R4 | new |
| T6 | `views/__tests__/RoomView.spec.js` | `del` rejects `ApiError(500)`: the dialog stays open with `en.rooms.chore.delete.error`, the row and the count are unchanged | R5 | new |
| — | `views/__tests__/RoomView.spec.js` | the four edit tests, now through the menu | R1 | existing, changed |
| — | `i18n/__tests__/locales.spec.js` | `ro` and `en` have the same keys | R6 | existing |
| — | `components/__tests__/ChoreRow.spec.js` and all other tests | unchanged behaviour (TEST-7) | — | existing |

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint` and `npm --prefix web run build`. The API is unchanged, so its tests need not run again (rule 8).

Manual checks (TEST-8), with `start` and the emulators, on `http://localhost:5173/rooms/:roomId`:

1. At 360 px wide in DevTools, each row shows the ⋮ button without overflow, and the button measures 44 × 44 px.
2. Keyboard only: Tab reaches ⋮. Enter opens the menu, and the arrows move between Edit and Delete. Enter on Delete opens the dialog with Cancel focused: jsdom does not fire `after-enter`.
3. Delete a chore: the row goes and the Rooms card shows one chore less.
4. Switch the language to Romanian: the label and the dialog are in Romanian.

## Placeholders and tech debt

None.

## Size

- Production code: about 130 changed lines in 6 files:
  - `ChoreDeleteDialog.vue`: about 70 lines;
  - `ChoreRow.vue`: about +20 lines;
  - `chores.js`: about +16 lines;
  - `RoomChores.vue`: about +10 lines;
  - the two locale files: about +8 lines each.
- New runtime dependencies: none.
- Increment budget: fits.

## Risks

- A closed `v-menu` keeps its content in the overlay DOM, so `inBody` could find a stale item: every test uses only the first row's menu (Step 6).
- The ⋮ glyph could render small or off-centre. The 44 × 44 size is on the button, not the glyph, and manual check 1 verifies it.
- Deleting the last chore of a room hides the list. The dialog stays mounted outside the `v-if` (Step 4), and the "no chores" text shows.
