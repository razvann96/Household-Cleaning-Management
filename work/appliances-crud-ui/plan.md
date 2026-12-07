---
task: appliances-crud-ui
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Add, rename and delete a room's appliances in the web app

## Summary

The rooms store gains `addAppliance`, `renameAppliance` and `removeAppliance`; the chores store gains `renameAppliance` and `dropAppliance` to stay in step, and add reloads the chores (the new appliance's catalog chores, D65). On the Room page each appliance chip opens a `v-menu` (Rename, Delete) and an "Add appliance" button follows the chips. Two new dialogs, modelled on the room dialogs: `ApplianceFormDialog` (add or rename) and `ApplianceDeleteDialog` (chore count, cascade, 409 retry). They are rendered outside RoomView's state branches, as the room dialogs, so a chores reload does not close them (R8).

## Context

- `web/src/stores/rooms.js`: `roomsPath()`, `create` / `rename` / `remove`; writes reject with the `ApiError` and change nothing on failure. `http.js` already exports `post`, `patch`, `del` (a 204 reads as `null`).
- `web/src/stores/chores.js`: `renameRoom`, `dropRoom`, `load()` (never rejects; sets `state` to `loading`, then `loaded` or `error`). Each chore carries an `appliance` copy `{ type, name }` or `null` (D65, D72; `toChoreRecord` spreads the stored data).
- `web/src/views/RoomView.vue` (122 lines): chips from `room.appliances` with `applianceLabel` (given name, else catalog name); room dialogs inside `<template v-if="room">` after the branches.
- `RoomFormDialog.vue`, `RoomDeleteDialog.vue`: the patterns to copy: `pending` guard, trimmed 1–60 check, `fields.name` → translated message (VUE-5, VUE-7), `@after-enter` focus on Cancel, 409 → `chores.load()` and stay open.
- API (`api/src/routes/households.js:267-354`): `POST .../rooms/:roomId/appliances` `{ type, name?, locale? }` → 201 room, 409 exists or chore cap, 404 room; `PATCH .../appliances/:type` `{ name }` → 200 room; `DELETE .../appliances/:type` → 204, 409 with chores unless `?cascade=true` (exact string), 404. Name: `checkName`, trimmed 1–60.
- Appliance types: keys of `catalog.appliances` in `web/src/i18n/locales/catalog/en.json` (15), as rooms-crud-ui did for room types (scope option).
- The web app never reads a room's `choreCount` (grep), so a local delete need not adjust it.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/stores/rooms.js` | modify | `replaceRoom` helper, `addAppliance`, `renameAppliance`, `removeAppliance` |
| 2 | `web/src/stores/chores.js` | modify | `renameAppliance`, `dropAppliance` |
| 3 | `web/src/components/ApplianceFormDialog.vue` | create | add (type + name) or rename dialog, name check, errors |
| 4 | `web/src/components/ApplianceDeleteDialog.vue` | create | confirmation with the appliance's chore count, cascade, 409 retry |
| 5 | `web/src/views/RoomView.vue` | modify | chip menus, "Add appliance" button, free types, both dialogs |
| 6 | `web/src/i18n/locales/rooms/en.json` | modify | `rooms.appliances.*` keys |
| 7 | `web/src/i18n/locales/rooms/ro.json` | modify | the same keys in Romanian |

## Steps

### Step 1. Chores store

- `renameAppliance(roomId, type, name)`: map each chore with `chore.room?.id === roomId && chore.appliance?.type === type` to `{ ...chore, appliance: { ...chore.appliance, name } }` (the API did the same, D65).
- `dropAppliance(roomId, type)`: filter those chores out (cascade deleted them in the API, D64). Return both.

### Step 2. Rooms store (VUE-2, VUE-3)

Add `const replaceRoom = (room) => { rooms.value = rooms.value.map((old) => (old.id === room.id ? room : old)); }` and use it in `rename` too (same behaviour). `appliancesPath = (roomId) => \`${roomsPath()}/${roomId}/appliances\``.

```javascript
async function addAppliance(roomId, { type, name, locale }) {
  const room = await post(appliancesPath(roomId), { type, name, locale });
  replaceRoom(room); // 201 answers the whole room
  await useChoresStore().load(); // the appliance's catalog chores (D65)
  return room;
}

async function renameAppliance(roomId, type, name) {
  const room = await patch(`${appliancesPath(roomId)}/${type}`, { name });
  replaceRoom(room);
  const saved = room.appliances.find((item) => item.type === type)?.name ?? name;
  useChoresStore().renameAppliance(roomId, type, saved); // the API updated the copies (DATA-8)
  return room;
}

async function removeAppliance(roomId, type, { cascade }) {
  await del(`${appliancesPath(roomId)}/${type}${cascade ? "?cascade=true" : ""}`);
  const room = roomById(roomId);
  replaceRoom({ ...room, appliances: room.appliances.filter((item) => item.type !== type) });
  useChoresStore().dropAppliance(roomId, type);
}
```

Return the three actions. On any rejection nothing above the `await` has changed the stores (R10).

### Step 3. `ApplianceFormDialog.vue`

- Props: `modelValue` (Boolean), `room` (Object, required), `appliance` (Object, default `null`: given means rename), `label` (String, default `""`: the shown name), `types` (Array, default `[]`: the free catalog types). Emits `update:modelValue`.
- State as `RoomFormDialog`: `type`, `name`, `nameError`, `errorKey`, `pending`; `MAX_NAME_LENGTH = 60` with the comment that it equals `checkName` in `api/src/validation/households.js`.
- On open (`watch(() => props.modelValue)`): `type = null`, `name = props.appliance ? props.label : ""`, both messages `null` (R5: prefilled with the shown name).
- Add only: `v-select` (`data-testid="appliance-type"`), items `props.types.map((key) => ({ value: key, title: t(\`catalog.appliances.${key}\`) }))` (R3). `pickType` as in `RoomFormDialog`: the translated type name replaces an empty or still-suggested name. Save disabled until a type is picked.
- Name `v-text-field` (`data-testid="appliance-name"`, `:error-messages`, `autofocus` on rename), Cancel and Save (`data-testid="appliance-save"`) with `min-height="44"` (VUE-6), `v-form @submit.prevent="submit"`.
- `submit()` follows `RoomFormDialog.submit` (pending guard, trim, 1–60 check → `rooms.form.error.name`, no request; R6), with:

```javascript
try {
  if (props.appliance) {
    await rooms.renameAppliance(props.room.id, props.appliance.type, trimmed);
  } else {
    await rooms.addAppliance(props.room.id, { type: type.value, name: trimmed, locale: locale.value });
  }
  close();
} catch (error) {
  if (error instanceof ApiError && error.fields.name) {
    nameError.value = "rooms.form.error.name"; // API text is developer text (VUE-5, VUE-7)
  } else {
    errorKey.value = "rooms.appliances.form.error"; // 409 exists or cap, 404, other 400s, network (R10)
  }
} finally {
  pending.value = false;
}
```

- Title: `rooms.appliances.form.addTitle` or `renameTitle`; `errorKey` shows as `BaseState type="error"` in the card. Target about 125 lines.

### Step 4. `ApplianceDeleteDialog.vue`

- Props: `modelValue`, `room` (required), `appliance` (required), `label` (String). Emits `update:modelValue`. No router, no `deleting` event: the user stays on the page (R9).
- `count = computed(() => chores.byRoom(props.room.id).filter((chore) => chore.appliance?.type === props.appliance.type).length)` (R7, D64's rule).
- Title `rooms.delete.title` with `{ name: label }` (same wording); text `rooms.appliances.delete.message` and button `rooms.appliances.delete.confirm`, both plural with n = count; Cancel first, `ref="cancelButton"`, focused in `@after-enter` (R7), `data-testid="confirm-appliance-delete"` on the error-coloured button.
- `confirm()`: pending guard; `const cascade = count.value > 0`; `await rooms.removeAppliance(room.id, appliance.type, { cascade })`, then `close()`. On an `ApiError` 409 with `!cascade`: `await chores.load()`; the dialog stays open with the new count and the cascade wording; if `chores.state === "error"`, `errorKey = "rooms.appliances.delete.error"` (R8). Any other failure: the same `errorKey` (404, network). `finally`: `pending = false`. Target about 85 lines.

### Step 5. RoomView

- Imports: both dialogs and `catalog` from `@/i18n/locales/catalog/en.json`. State: `selected = ref(null)` (the appliance the menu acted on), `applianceFormOpen`, `applianceDeleteOpen`.
- `freeTypes = computed(() => Object.keys(catalog.catalog.appliances).filter((type) => !room.value?.appliances?.some((item) => item.type === type)))`.
- `openAdd()`: `selected = null`, form open. `openRename(appliance)` / `openDelete(appliance)`: `selected = appliance`, open the dialog.
- Appliances section: `<p v-if="!room.appliances?.length">` keeps `rooms.noAppliances`; then one `div.d-flex.flex-wrap.ga-2.mb-6` with, per appliance, a `v-menu` whose `#activator="{ props: menu }"` is a `v-chip v-bind="menu"` (`data-testid="appliance-<type>"`, scoped class with `min-height: 44px`, VUE-6) and whose content is a `v-list` with two `v-list-item`s (`rooms.actions.rename` / `rooms.actions.delete`, `data-testid="rename-appliance"` / `"delete-appliance"`, `min-height="44"`) (R2). After the chips: `v-btn` `rooms.appliances.add` (`variant="tonal"`, `min-height="44"`, `:disabled="!freeTypes.length"`, `data-testid="add-appliance"`) (R2, R3).
- In `<template v-if="room">`: `<ApplianceFormDialog v-model="applianceFormOpen" :room :appliance="selected" :label="selected ? applianceLabel(selected) : ''" :types="freeTypes" />` and `<ApplianceDeleteDialog v-if="selected" v-model="applianceDeleteOpen" :room :appliance="selected" :label="applianceLabel(selected)" />`. `selected` keeps the object after a delete, so the dialog is still mounted when it closes itself (a `v-if` on the live appliance would unmount it first, and Vue drops emits from an unmounted component, leaving `applianceDeleteOpen` true).
- RoomView grows to about 170 lines (VUE-1). Past 200, move the section into `components/RoomAppliances.vue`.

### Step 6. Translations (VUE-5)

Same keys in `rooms/en.json` and `rooms/ro.json`, under `rooms.appliances`: `add`; `form.{addTitle,renameTitle,type,name,error}`; `delete.{message,confirm,error}`. `delete.message` and `delete.confirm` have three plural forms, e.g. "Delete appliance | Delete appliance and {n} chore | Delete appliance and {n} chores" / "Șterge aparatul | Șterge aparatul și {n} treabă | Șterge aparatul și {n} treburi". Rename/Delete, Save/Cancel, the name message and the delete title reuse the existing `rooms.*` keys.

## Interfaces and data

| Screen | Action | Request | Result |
| --- | --- | --- | --- |
| Room | Add appliance → type, name → Save | `POST /api/households/:id/rooms/:roomId/appliances` `{ type, name, locale }` | 201: chip added, chores reloaded; error: message in the dialog |
| Room | chip → Rename → name → Save | `PATCH .../appliances/:type` `{ name }` | 200: chip and chores' `appliance.name` updated |
| Room | chip → Delete → confirm | `DELETE .../appliances/:type[?cascade=true]` | 204: chip and its chores gone; 409 (plain): chores reloaded, dialog stays open |

Store API: `rooms.addAppliance(roomId, { type, name, locale })`, `rooms.renameAppliance(roomId, type, name)`, `rooms.removeAppliance(roomId, type, { cascade })`, `chores.renameAppliance(roomId, type, name)`, `chores.dropAppliance(roomId, type)`. No data model change, no new dependency.

## Tests

The specs already mock `get`, `post`, `patch`, `del` (TEST-5). Menus and dialogs teleport to `body`: use the existing `inBody` helper; the type with `findComponent(VSelect).setValue(...)` as in RoomsView.spec. A fixture room with appliance chores: chores with `appliance: { type: "fridge", name: "" }`.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `stores/__tests__/rooms.spec.js` | `addAppliance("kitchen", { type: "oven", name: "Cuptor", locale: "ro" })` posts to `.../rooms/kitchen/appliances`, replaces the room with the answer and calls `get(".../chores")` again | R1, R4 | new |
| T2 | `stores/__tests__/rooms.spec.js` | `renameAppliance("kitchen", "fridge", "Frigider mic")`: PATCH path and body; the room's fridge and the kitchen's fridge chores show the new name; a fridge chore of another room does not | R1, R5 | new |
| T3 | `stores/__tests__/rooms.spec.js` | `removeAppliance("kitchen", "fridge", { cascade: true })`: `del(".../appliances/fridge?cascade=true")`; fridge gone from the room; its chores dropped, the kitchen's other chores kept | R1, R9 | new |
| T4 | `views/__tests__/RoomView.spec.js` | clicking the fridge chip shows Rename and Delete; a room without appliances shows `noAppliances` and an enabled "Add appliance" | R2 | new |
| T5 | `views/__tests__/RoomView.spec.js` | Add: the select offers 13 types (no fridge, no oven); picking `dishwasher` fills "Dishwasher"; Save with "  Dishwasher  " sends `{ type: "dishwasher", name: "Dishwasher", locale: "en" }`; a "Dishwasher" chip and the reloaded dishwasher chore show | R3, R4 | new |
| T6 | `views/__tests__/RoomView.spec.js` | a room with all 15 catalog types: "Add appliance" is disabled | R3 | new |
| T7 | `views/__tests__/RoomView.spec.js` | Rename the fridge (prefilled "Fridge") to "Frigider mic": PATCH `.../appliances/fridge`; the chip reads "Frigider mic"; the fridge chore's `appliance.name` too | R5 | new |
| T8 | `views/__tests__/RoomView.spec.js` | a name of spaces: `rooms.form.error.name` by the field, `patch` not called | R6 | new |
| T9 | `views/__tests__/RoomView.spec.js` | `patch` rejects 400 `fields.name`: translated message by the field, developer text absent | R6 | new |
| T10 | `views/__tests__/RoomView.spec.js` | fridge with 2 chores: button "Delete appliance and 2 chores"; confirm → `del(".../appliances/fridge?cascade=true")`; no fridge chip, no fridge chore; route still `/rooms/a`; dialog closed | R7, R9 | new |
| T11 | `views/__tests__/RoomView.spec.js` | fridge shown with 0 chores; `del` rejects 409, reload returns 1 fridge chore: dialog open with "Delete appliance and 1 chore", fridge still in the store, `del` called once | R8 | new |
| T12 | `views/__tests__/RoomView.spec.js` | `post` rejects 409: `rooms.appliances.form.error` shows in the dialog; the store's room is unchanged | R10 | new |
| — | all existing web specs (RoomView, RoomsView, rooms, chores, http, locales) | unchanged; `locales.spec` checks the new keys match in ro and en | — | existing |

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`. The API is unchanged; its suite does not run again. Manual checks in task-testing: Cancel has the focus when the delete dialog opens (jsdom runs no transition); the chip menu by keyboard (Enter opens it, arrows move); the 360 px layout of the chips, button and both dialogs.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | the scope needs no placeholder | — |

## Size

- Production code: about 300 changed lines in 5 files (rooms store 35, chores store 18, ApplianceFormDialog 125, ApplianceDeleteDialog 85, RoomView 45), plus about 30 translation lines in 2 files; new runtime dependencies: none
- Increment budget: fits at the edge (7 files). If the dialogs run longer, trim comments and template repetition before anything else; do not move logic into the room dialogs (scope: out of scope)

## Risks

- An add reloads the chores, so RoomView shows its loading state briefly and, if the reload fails, the error state although the appliance was added: the same trade-off as the room 409 retry; the chip shows after a page reload.
- `v-menu` activator and items in jsdom: the content teleports to `body` and may open after a tick; use `flushPromises` or `vi.waitFor` before querying.
- The web appliance keys could drift from `catalog.json`: the API answers 400 `fields.type`, shown as the general error (scope, option chosen).
- Romanian counts of 20 and more lack "de" in the new strings too: TD-rooms-chores-views-F2 (`romanian-plurals`); no new entry.

## Changes since the previous version

None (version 1).
