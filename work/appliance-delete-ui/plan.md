---
task: appliance-delete-ui
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Delete a room's appliance in the web app

## Summary

A Delete item joins Rename in each appliance chip menu on the Room page. It opens a new `ApplianceDeleteDialog`, a copy of `RoomDeleteDialog`'s pattern (count from the chores store, Cancel focused, cascade only when the count is above 0, a 409 reloads the chores and asks again). The rooms store gains `removeAppliance`, the chores store `dropAppliance`. `ApplianceFormDialog` keeps a snapshot of its types while open (removes TD-appliances-crud-ui-F1).

## Context

- `web/src/components/RoomDeleteDialog.vue`: the model for the new dialog (pending guard, `focusCancel` on `after-enter`, 409 → `chores.load()`, one error key); no navigation and no `deleting` event are needed here, the room stays.
- `web/src/stores/rooms.js`: `remove(id, { cascade })` and the private `replaceRoom`; `appliancesPath(roomId)` already exists.
- `web/src/stores/chores.js`: `dropRoom`, `renameAppliance` (the chore's `appliance` may be `null`; match with `chore.appliance?.type`).
- `web/src/views/RoomView.vue`: dialogs live under `v-if="room"` outside the state branches, so a chores reload (409 path) keeps them open; `freeTypes` derives from `room.appliances`, so R4's "offered again" needs no extra code.
- ARCHITECTURE D64 (409 unless `?cascade=true`), D87 (room delete flow), D89 (chip menu), D91 (store updates); VUE-2, VUE-3, VUE-5, VUE-6, TEST-4, TEST-5.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/stores/chores.js` | modify | `dropAppliance(roomId, type)` |
| 2 | `web/src/stores/rooms.js` | modify | `removeAppliance(roomId, type, { cascade })` (R1) |
| 3 | `web/src/components/ApplianceDeleteDialog.vue` | create | the confirmation (R3–R6) |
| 4 | `web/src/views/RoomView.vue` | modify | Delete menu item, `toDelete` state, render the dialog (R2) |
| 5 | `web/src/components/ApplianceFormDialog.vue` | modify | types snapshot while open (R7) |
| 6 | `web/src/i18n/locales/rooms/en.json`, `ro.json` | modify | `rooms.appliances.delete.*` keys (VUE-5) |
| 7 | `web/src/stores/__tests__/rooms.spec.js`, `web/src/views/__tests__/RoomView.spec.js` | modify | tests T1–T6 |

## Steps

### Step 1. Chores store: `dropAppliance`

After `dropRoom`, add and export:

```js
// After an appliance delete: its chores are gone in the API too (cascade, D64).
function dropAppliance(roomId, type) {
  chores.value = chores.value.filter(
    (chore) => !(chore.room?.id === roomId && chore.appliance?.type === type),
  );
}
```

### Step 2. Rooms store: `removeAppliance`

After `renameAppliance`, add and export. The DELETE answers 204 with no body, so the room is rebuilt locally; nothing changes before the request succeeds (the `await` throws first). A `map`, as `remove` filters, so a room gone meanwhile (household switch) cannot throw after a successful delete.

```js
async function removeAppliance(roomId, type, { cascade }) {
  await del(`${appliancesPath(roomId)}/${type}${cascade ? "?cascade=true" : ""}`);
  rooms.value = rooms.value.map((room) =>
    room.id === roomId
      ? { ...room, appliances: room.appliances.filter((item) => item.type !== type) }
      : room,
  );
  useChoresStore().dropAppliance(roomId, type);
}
```

### Step 3. Locale keys

Add `rooms.appliances.delete` to both files (same keys; Cancel reuses `rooms.delete.cancel`). The `\|` below is Markdown escaping: the JSON values use a plain `|`.

| Key | en | ro |
| --- | --- | --- |
| `title` | `Delete {name}?` | `Ștergi {name}?` |
| `message` | `The appliance has no chores. \| Its {n} chore will be deleted too. \| Its {n} chores will be deleted too.` | `Aparatul nu are treburi. \| Treaba lui va fi ștearsă și ea. \| Cele {n} treburi ale lui vor fi șterse și ele.` |
| `confirm` | `Delete appliance \| Delete appliance and {n} chore \| Delete appliance and {n} chores` | `Șterge aparatul \| Șterge aparatul și {n} treabă \| Șterge aparatul și {n} treburi` |
| `error` | `The appliance could not be deleted. Try again later.` | `Aparatul nu a putut fi șters. Încearcă din nou mai târziu.` |

### Step 4. `ApplianceDeleteDialog.vue`

Copy the structure of `RoomDeleteDialog.vue` and change:

- Props: `modelValue` (Boolean, required), `room` (Object, required), `appliance` (Object, default `null` until a Delete is chosen), `label` (String, default `""`: the name the page shows, from `applianceLabel`). Emits only `update:modelValue`. No router.
- `count`: 0 without an appliance, else `chores.byRoom(props.room.id).filter((chore) => chore.appliance?.type === props.appliance.type).length`.
- Title `t("rooms.appliances.delete.title", { name: label })`; message and confirm button use `rooms.appliances.delete.message` / `.confirm` with `count`; `data-testid="appliance-delete-message"` and `"confirm-appliance-delete"` (unique: the room dialog's test IDs stay in the DOM).
- Same `watch` clearing `errorKey` on open, same `focusCancel` on `@after-enter`, same `flex-wrap` actions with 44 px buttons (VUE-6).
- `confirm()`:

```js
async function confirm() {
  if (pending.value) {
    return;
  }
  const cascade = count.value > 0; // the count shown is the count sent (R4)
  pending.value = true;
  errorKey.value = null;
  try {
    await rooms.removeAppliance(props.room.id, props.appliance.type, { cascade });
    close();
  } catch (error) {
    if (error instanceof ApiError && error.status === 409 && !cascade) {
      await chores.load(); // stale count: show the new one, the user confirms again (R5)
      if (chores.state === "error") {
        errorKey.value = "rooms.appliances.delete.error";
      }
    } else {
      errorKey.value = "rooms.appliances.delete.error"; // 404, network (R6)
    }
  } finally {
    pending.value = false;
  }
}
```

### Step 5. `RoomView.vue`

- Import `ApplianceDeleteDialog`; add `const deleteApplianceOpen = ref(false)` and `const toDelete = ref(null)` (the appliance being deleted; not cleared on close, so the leave transition keeps its title).
- `function openDelete(appliance) { toDelete.value = appliance; deleteApplianceOpen.value = true; }`
- In the chip's `v-list`, after Rename, a `v-list-item` with `min-height="44"`, `data-testid="delete-appliance"`, text `t("rooms.actions.delete")`, `@click="openDelete(appliance)"` (R2).
- Inside the existing `<template v-if="room">`, after `ApplianceFormDialog`:

```vue
<!-- Always mounted, as ApplianceFormDialog, so the open watch and after-enter run on the first open too. -->
<ApplianceDeleteDialog
  v-model="deleteApplianceOpen"
  :room="room"
  :appliance="toDelete"
  :label="toDelete ? applianceLabel(toDelete) : ''"
/>
```

- Update the comment above the dialogs: the 409 path of the appliance delete also reloads the chores.

### Step 6. `ApplianceFormDialog.vue` (R7)

- Add `const offered = ref([])`; in the existing open `watch`, set `offered.value = [...props.types]` (the watch runs before the render, flush `pre`).
- `typeItems` maps `offered.value` instead of `props.types`. Update the `types` prop comment: "read when the dialog opens".
- Remove nothing else; the rename path does not use the types.

## Interfaces and data

- UI: chip menu Rename, **Delete** → dialog "Delete {name}?", message with the count, buttons Cancel (focused) and "Delete appliance [and N chores]"; error text in the dialog.
- Store: `rooms.removeAppliance(roomId, type, { cascade }) → Promise<void>`, rejects with the `ApiError`, stores unchanged; `chores.dropAppliance(roomId, type)`.
- API used (unchanged): `DELETE /api/households/:householdId/rooms/:roomId/appliances/:type[?cascade=true]` → 204 / 404 / 409.
- No data model change, no configuration, no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `stores/__tests__/rooms.spec.js` (appliances) | with `seedAppliances()`, `removeAppliance("kitchen", "fridge", { cascade: true })` calls `del("/households/h1/rooms/kitchen/appliances/fridge?cascade=true")`; the kitchen has no fridge, the other room still has it; chores are `[c2, c3]` | R1 | new |
| T2 | `views/__tests__/RoomView.spec.js` | the chip menu shows Rename and Delete (extend "opens a menu with Rename…", renamed to "…with Rename and Delete…") | R2 | existing, changed |
| T3 | same | fridge with 2 chores: the dialog title contains "Fridge", the confirm button reads "Delete appliance and 2 chores", the focused element is Cancel (`vi.waitFor` on `document.activeElement`); confirm → `del` with `?cascade=true`, the dialog closes, no `appliance-fridge` chip, no fridge chore title on the page, the add dialog's items contain `fridge` | R3, R4 | new |
| T4 | same | no fridge chores at first, `del` rejects `ApiError(409)`, the chores reload returns a fridge chore: `del` called once without `cascade`, the dialog still open with "Delete appliance and 1 chore", the chip still there | R5 | new |
| T5 | same | `del` rejects `ApiError(404)`: the translated `rooms.appliances.delete.error` is shown, the dialog stays open, the room in the store equals `ROOM`, the chores unchanged | R6 | new |
| T6 | same | add a dishwasher with the chores reload held pending (a deferred promise for the second chores GET): while pending, the type select's selection text is "Dishwasher", never `dishwasher`; resolve and flush | R7 | new |

If `after-enter` does not fire in jsdom (T3's focus check), the developer drops that assertion, notes it in `dev-log.md`, and task-testing checks the focus by hand.

Existing tests to run again: all of `web` (`RoomView.spec.js`, `rooms.spec.js`, `chores.spec.js`, `locales.spec.js` which keeps ro/en keys equal).

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`. The API is untouched; `npm --prefix api test` runs once before the push as the full `test` command.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

Resolves TD-appliances-crud-ui-F1 (task-doc-updates marks it closed).

## Size

- Production code: about 150 changed lines in 7 files (dialog ~100, `RoomView` ~20, stores ~15, form dialog ~5, locales ~12); new runtime dependencies: none
- Increment budget: fits

## Risks

- About 60 lines duplicated from `RoomDeleteDialog` (chosen in scope): accepted; a shared dialog is a later refactor if a third delete appears.
- A chore whose `appliance` is `null` or missing must never match: `?.type` against a string type never equals `undefined`; T1 keeps `c3`.
- The stores update before `close()`, so the fading dialog may show the 0-chore wording for one frame: accepted (the room dialog drops its chores the same way before navigating).
- A failed reload after a 409 (R6) leaves the rooms and chores lists unchanged; only `chores.state` becomes `error`, so the page behind the open dialog shows its load error, as in the room flow.
- After a successful delete `toDelete` still holds the removed appliance: the dialog is closed and its count is 0, so nothing shows; the next Delete click replaces it.

## Changes since the previous version

—
