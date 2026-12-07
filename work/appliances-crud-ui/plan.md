---
task: appliances-crud-ui
artifact: plan
version: 2               # +1 for every revision
scope_version: 2
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Add and rename a room's appliances in the web app

## Summary

The rooms store gains `addAppliance` and `renameAppliance`; the chores store gains `renameAppliance` to stay in step, and add reloads the chores (the new appliance's catalog chores, D65). On the Room page each appliance chip opens a `v-menu` with one item, Rename (appliance-delete-ui adds Delete), and an "Add appliance" button follows the chips. One new dialog, `ApplianceFormDialog` (add or rename), modelled on `RoomFormDialog`. It is rendered outside RoomView's state branches, as the room dialogs, so the chores reload of an add does not unmount it mid-submit.

## Context

- `web/src/stores/rooms.js`: `roomsPath()`, `create` / `rename` / `remove`; writes reject with the `ApiError` and change nothing on failure. `http.js` already exports `post` and `patch`.
- `web/src/stores/chores.js` (76 lines): `renameRoom`, `dropRoom`, `load()` (never rejects; sets `state` to `loading`, then `loaded` or `error`). Each chore carries an `appliance` copy `{ type, name }` or `null` (D65, D72).
- `web/src/views/RoomView.vue` (122 lines): chips from `room.appliances` with `applianceLabel` (given name, else catalog name); room dialogs inside `<template v-if="room">` after the state branches; a `chores.load()` turns the page to its loading branch.
- `web/src/components/RoomFormDialog.vue` (147 lines): the pattern to copy: open-reset `watch`, `pickType` suggestion, `pending` guard, trimmed 1–60 check, `fields.name` → translated message (VUE-5, VUE-7).
- API (`api/src/routes/households.js`): `POST .../rooms/:roomId/appliances` `{ type, name?, locale? }` → 201 room, 409 type exists or chore cap, 404 room; `PATCH .../appliances/:type` `{ name }` → 200 room, 404. Name: `checkName`, trimmed 1–60.
- Appliance types: keys of `catalog.appliances` in `web/src/i18n/locales/catalog/en.json` (15), as rooms-crud-ui did for room types (scope option).
- Fixtures: `RoomView.spec.js` room has `fridge` (name "") and `oven` ("Old oven"), so 13 types are free; `rooms.spec.js` `KITCHEN.appliances` is `["oven"]` (strings), so T1–T2 use their own fixture with `{ type, name }` objects.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/stores/rooms.js` | modify | `replaceRoom` helper, `addAppliance`, `renameAppliance` |
| 2 | `web/src/stores/chores.js` | modify | `renameAppliance` |
| 3 | `web/src/components/ApplianceFormDialog.vue` | create | add (type + name) or rename dialog, name check, errors |
| 4 | `web/src/views/RoomView.vue` | modify | chip menus, "Add appliance" button, free types, the dialog |
| 5 | `web/src/i18n/locales/rooms/en.json` | modify | `rooms.appliances.*` keys |
| 6 | `web/src/i18n/locales/rooms/ro.json` | modify | the same keys in Romanian |

## Steps

### Step 1. Chores store

`renameAppliance(roomId, type, name)`: map each chore with `chore.room?.id === roomId && chore.appliance?.type === type` to `{ ...chore, appliance: { ...chore.appliance, name } }` (the API did the same, D65). Return it.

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
  // The stored name, as rename() uses room.name; the API always returns the appliance.
  const saved = room.appliances.find((item) => item.type === type).name;
  useChoresStore().renameAppliance(roomId, type, saved);
  return room;
}
```

Return both actions. On any rejection nothing before the `await` has changed the stores (R7).

### Step 3. `ApplianceFormDialog.vue`

- Props: `modelValue` (Boolean, required), `room` (Object, required), `appliance` (Object, default `null`: given means rename), `label` (String, default `""`: the shown name), `types` (Array, default `[]`: the free catalog types). Emits `update:modelValue`.
- State as `RoomFormDialog`: `type`, `name`, `nameError`, `errorKey`, `pending`; `MAX_NAME_LENGTH = 60` with the comment that it equals `checkName` in `api/src/validation/households.js`.
- On open (`watch(() => props.modelValue)`): `type = null`, `name = props.appliance ? props.label : ""`, both messages `null` (R5: prefilled with the shown name).
- Add only: `v-select` (`data-testid="appliance-type"`), items `props.types.map((key) => ({ value: key, title: t(\`catalog.appliances.${key}\`) }))` (R3). `pickType` as in `RoomFormDialog`: the translated type name replaces an empty or still-suggested name. Save disabled until a type is picked.
- Name `v-text-field` (`data-testid="appliance-name"`, `:error-messages`, `:autofocus="!!appliance"`), Cancel and Save (`data-testid="appliance-save"`) with `min-height="44"` (VUE-6), `v-form @submit.prevent="submit"`.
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
    errorKey.value = "rooms.appliances.form.error"; // 409 exists or cap, 404, other 400s, network (R7)
  }
} finally {
  pending.value = false;
}
```

- Title: `rooms.appliances.form.addTitle` or `renameTitle`; `errorKey` shows as `BaseState type="error"` in the card. No `saved` emit (nobody listens).

### Step 4. RoomView

- Imports: `ApplianceFormDialog` and `catalog` from `@/i18n/locales/catalog/en.json`. State: `selected = ref(null)` (the appliance being renamed; `null` means add), `applianceFormOpen = ref(false)`.
- `freeTypes = computed(() => Object.keys(catalog.catalog.appliances).filter((type) => !room.value?.appliances?.some((item) => item.type === type)))` (R3).
- `openForm(appliance = null)`: `selected = appliance`, `applianceFormOpen = true`.
- Appliances section (R2): `<p v-if="!room.appliances?.length" class="mb-2">` keeps `rooms.noAppliances`; then one `div.d-flex.flex-wrap.ga-2.mb-6` with, per appliance, a `v-menu` whose `#activator="{ props: menu }"` is a `v-chip v-bind="menu"` (`data-testid="appliance-<type>"`, scoped class `.appliance-chip { min-height: 44px; }`, VUE-6) and whose content is a `v-list` with one `v-list-item` (`rooms.actions.rename`, `data-testid="rename-appliance"`, `min-height="44"`, `@click="openForm(appliance)"`). After the chips, in the same `div`: `v-btn` `rooms.appliances.add` (`variant="tonal"`, `min-height="44"`, `:disabled="!freeTypes.length"`, `data-testid="add-appliance"`, `@click="openForm()"`) (R2, R3).
- In `<template v-if="room">`, next to the room dialogs: `<ApplianceFormDialog v-model="applianceFormOpen" :room="room" :appliance="selected" :label="selected ? applianceLabel(selected) : ''" :types="freeTypes" />`. It must stay there: `addAppliance` awaits `chores.load()`, which switches the page to its loading branch while the dialog is still submitting; inside `v-else` the dialog would unmount, its close emit would be dropped and it would reopen with `applianceFormOpen` still true. T5 checks the dialog is closed after an add.
- RoomView grows to about 185 lines (VUE-1). If it passes 200, move the appliances section (menu, chips, button, `freeTypes`, the dialog) into `components/RoomAppliances.vue` with a `room` prop; this adds one file (7 in all).

### Step 5. Translations (VUE-5)

Same keys in `rooms/en.json` and `rooms/ro.json`, under `rooms.appliances`: `add` ("Add appliance" / "Adaugă aparat"); `form.{addTitle,renameTitle,type,name,error}` ("Add an appliance", "Rename appliance", "Appliance type", "Appliance name", "The appliance could not be saved. Try again later."). Rename, Save, Cancel and the name message reuse the existing `rooms.*` keys.

## Interfaces and data

| Screen | Action | Request | Result |
| --- | --- | --- | --- |
| Room | Add appliance → type, name → Save | `POST /api/households/:id/rooms/:roomId/appliances` `{ type, name, locale }` | 201: chip added, chores reloaded, dialog closed; error: message in the dialog |
| Room | chip → Rename → name → Save | `PATCH .../appliances/:type` `{ name }` | 200: chip and chores' `appliance.name` updated; error: message in the dialog |

Store API: `rooms.addAppliance(roomId, { type, name, locale })`, `rooms.renameAppliance(roomId, type, name)`, `chores.renameAppliance(roomId, type, name)`. No data model change, no new dependency.

## Tests

The specs already mock `get`, `post`, `patch` (TEST-5). Menus and dialogs teleport to `body`: use the existing `inBody` helper; the type with `findComponent(VSelect).setValue(...)` as in RoomsView.spec. Fixture chores with `appliance: { type: "fridge", name: "" }`.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `stores/__tests__/rooms.spec.js` | `addAppliance("kitchen", { type: "oven", name: "Cuptor", locale: "ro" })` posts to `.../rooms/kitchen/appliances` with that body, replaces the room with the answer and calls `get(".../chores")` again | R1, R4 | new |
| T2 | `stores/__tests__/rooms.spec.js` | `renameAppliance("kitchen", "fridge", "Frigider mic")`: PATCH path and body; the room's fridge and the kitchen's fridge chores show the new name; a fridge chore of another room does not | R1, R5 | new |
| T3 | `views/__tests__/RoomView.spec.js` | clicking the fridge chip shows a menu with Rename; a room without appliances shows `noAppliances` and an enabled "Add appliance" | R2 | new |
| T4 | `views/__tests__/RoomView.spec.js` | Add: the select offers 13 types (no fridge, no oven); picking `dishwasher` fills "Dishwasher"; Save with "  Dishwasher  " sends `{ type: "dishwasher", name: "Dishwasher", locale: "en" }`; a "Dishwasher" chip and the reloaded dishwasher chore show; the dialog is closed | R3, R4 | new |
| T5 | `views/__tests__/RoomView.spec.js` | a room with all 15 catalog types: "Add appliance" is disabled | R3 | new |
| T6 | `views/__tests__/RoomView.spec.js` | Rename the fridge (prefilled "Fridge") to "Frigider mic": PATCH `.../appliances/fridge`; the chip reads "Frigider mic"; the fridge chore's `appliance.name` too | R5 | new |
| T7 | `views/__tests__/RoomView.spec.js` | a name of spaces: `rooms.form.error.name` by the field, `patch` not called | R6 | new |
| T8 | `views/__tests__/RoomView.spec.js` | `patch` rejects 400 `fields.name`: translated message by the field, developer text absent | R6 | new |
| T9 | `views/__tests__/RoomView.spec.js` | `post` rejects 409: `rooms.appliances.form.error` shows in the dialog; the store's room is unchanged | R7 | new |
| — | all existing web specs (RoomView, RoomsView, rooms, chores, http, locales) | unchanged; `locales.spec` checks the new keys match in ro and en | — | existing |

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`. The API is unchanged; its suite does not run again. Manual checks in task-testing: the chip menu by keyboard (Enter opens it, arrows move); the 360 px layout of the chips, the button and the dialog.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | the menu simply has no Delete item until then (scope, Split) | appliance-delete-ui adds it |

## Size

Estimated from the measured files, Prettier's one attribute per line included:

| File | Lines | Basis |
| --- | --- | --- |
| `ApplianceFormDialog.vue` | ~150 | `RoomFormDialog.vue` is 147; two more props, one emit fewer |
| `RoomView.vue` | +~65 (to ~185) | imports, state, `freeTypes`, `openForm` ~15; `v-menu` + activator chip ~15; `v-list` + item ~10; add button ~9; dialog tag ~7; scoped style ~5; section rework ~4 |
| `stores/rooms.js` | ~22 | `replaceRoom`, path, two actions, return entries |
| `stores/chores.js` | ~10 | one action, return entry |

- Production code: about 250 changed lines in 4 files (5 if RoomView is split), plus about 16 translation lines in 2 files; new runtime dependencies: none
- Increment budget: fits (6–7 files, ~250 of ~300 lines)

## Risks

- An add reloads the chores, so RoomView shows its loading state briefly and, if the reload fails, the error state although the appliance was added: the same trade-off as the room 409 retry; the chip shows after a page reload.
- `v-menu` activator and items in jsdom: the content teleports to `body` and may open after a tick; use `flushPromises` or `vi.waitFor` before querying.
- The web appliance keys could drift from `catalog.json`: the API answers 400 `fields.type`, shown as the general error (scope, option chosen).

## Changes since the previous version

- C1: delete moved to appliance-delete-ui (scope v2): `ApplianceDeleteDialog`, `rooms.removeAppliance`, `chores.dropAppliance`, the `delete.*` keys and the old T3, T10, T11 are gone. Size rebuilt from measured files (form dialog ~150, not 125; RoomView counted per attribute): ~250 lines.
- Scope v2: R1 and R2 narrowed (no delete; the chip menu keeps one item, Rename); the old R10 is now R7 (T9, the submit comment). The dialog stays outside the state branches for add's chores reload (Step 4), no longer for a delete retry.
- Suggestion: `renameAppliance` drops `?? name` and passes the stored name from the answer only.
- Romanian-plurals risk removed: the new strings have no counts.
