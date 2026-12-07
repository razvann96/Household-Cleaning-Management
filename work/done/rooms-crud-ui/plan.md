---
task: rooms-crud-ui
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Add, rename and delete rooms in the web app

## Summary

`http.js` gains `patch` and `del`. The rooms store gains `create`, `rename` and `remove`, and it keeps the chores store in step (`renameRoom`, `dropRoom`). Two new dialogs do the work: `RoomFormDialog` (create, or rename) and `RoomDeleteDialog` (shows the chore count, handles cascade and the 409 retry). Rooms gets an "Add room" button. The Room page header gets Rename and Delete. RoomView renders the dialogs outside its state branches, so a chores reload does not close them (R7), and a `leaving` flag stops the not-found state from flashing after a delete (R8).

## Context

- `web/src/api/http.js`: `request(method, path, body)` and `ApiError` (`status`, `fields` only on a 400); exports `get`, `post` and `put` only.
- `web/src/stores/rooms.js`, `chores.js`: setup stores with `load`, `reset`, `roomById` / `byRoom`; `load()` sets `state` to `loading` but keeps the old list until the answer arrives.
- `web/src/views/RoomView.vue` (84 lines): `loading`, `failed` and `notFound` come from both stores' states, and `onMounted` loads both stores, so opening a new room's page reloads its chores (R3).
- `web/src/views/OnboardingView.vue`: the pattern to copy for the name check, for `fields.name`, for the `pending` guard and for translation keys in refs (VUE-5, VUE-7).
- API (`api/src/routes/households.js:188-265`, `validation/rooms.js`): `POST` `{ type, name?, locale? }` → 201 room; `PATCH` `{ name }` → 200 room; `DELETE` → 204, or 409 when the room has chores unless `?cascade=true` (the exact string), or 404. `checkName`: trimmed, 1–60 characters.
- Vuetify `VDialog` (installed source, `onAfterEnter`): emits `afterEnter`, then focuses the content element unless focus is already inside it. So focusing Cancel in `@after-enter` keeps the focus on Cancel (R6).
- Room types: the keys of `catalog.roomTypes` in `web/src/i18n/locales/catalog/en.json`. `locales.spec.js` already checks that ro and en have the same keys.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/api/http.js` | modify | `patch`, `del` |
| 2 | `web/src/stores/rooms.js` | modify | `create`, `rename`, `remove` |
| 3 | `web/src/stores/chores.js` | modify | `renameRoom`, `dropRoom` |
| 4 | `web/src/components/RoomFormDialog.vue` | create | create or rename dialog: type, name, check, errors |
| 5 | `web/src/components/RoomDeleteDialog.vue` | create | confirmation with the chore count, cascade, 409 retry |
| 6 | `web/src/views/RoomsView.vue` | modify | "Add room" button + form dialog, open the new room |
| 7 | `web/src/views/RoomView.vue` | modify | Rename / Delete in the header, both dialogs, `leaving` |
| 8 | `web/src/i18n/locales/rooms/en.json` | modify | new `rooms.*` keys |
| 9 | `web/src/i18n/locales/rooms/ro.json` | modify | the same keys in Romanian |

## Steps

### Step 1. HTTP client

Add `export const patch = (path, body) => request("PATCH", path, body);` and `export const del = (path) => request("DELETE", path);` (`delete` is a reserved word). A 204 already reads as `null`.

### Step 2. Chores store

Add `renameRoom(roomId, name)`, which replaces each matching chore with `{ ...chore, room: { ...chore.room, name } }`, and `dropRoom(roomId)`, which filters those chores out. Return both.

### Step 3. Rooms store (VUE-2, VUE-3)

Import `post`, `patch`, `del` and `useChoresStore`. Each action rejects with the `ApiError` and leaves the store unchanged on failure (R9).

```javascript
const roomsPath = () => `/households/${useHouseholdStore().currentId}/rooms`;

async function create({ type, name, locale }) {
  const room = await post(roomsPath(), { type, name, locale });
  rooms.value = [...rooms.value, room];
  return room;
}

async function rename(id, name) {
  const room = await patch(`${roomsPath()}/${id}`, { name });
  // The answer is the full room (toRoom), so the appliances stay.
  rooms.value = rooms.value.map((old) => (old.id === id ? room : old));
  useChoresStore().renameRoom(id, room.name); // the API updated the copies (DATA-8)
  return room;
}

async function remove(id, { cascade }) {
  await del(`${roomsPath()}/${id}${cascade ? "?cascade=true" : ""}`);
  rooms.value = rooms.value.filter((room) => room.id !== id);
  useChoresStore().dropRoom(id);
}
```

### Step 4. `RoomFormDialog.vue`

- Props: `modelValue` (Boolean, open) and `room` (Object, optional: given means rename). Emits `update:modelValue` and `saved` (the room). The rename call goes through the store (VUE-2).
- State: `type`, `name`, `nameError` and `errorKey` (translation keys), `pending`. `watch(() => props.modelValue)`: on open, reset everything. For a rename, `name = room.name`; for a create, `type = null` and `name = ""`.
- Create only: a `v-select` of the room types (`Object.keys(catalog.roomTypes)` from the en catalog file, items `{ value, title: t(\`catalog.roomTypes.${key}\`) }`). Picking a type sets `name` to the translated title (R2). Save is disabled until a type is picked.
- `v-text-field` for the name, with `autofocus` and `:error-messages`; no `maxlength`, so a too-long name gets the message instead of being cut. The form is a `v-form @submit.prevent`. Cancel closes the dialog. All buttons have `min-height="44"` (VUE-6).
- `submit()`, as in OnboardingView:

```javascript
if (pending.value) {
  return; // Enter in the field submits again
}
const trimmed = name.value.trim();
if (trimmed.length < 1 || trimmed.length > MAX_NAME_LENGTH) {
  nameError.value = "rooms.form.error.name"; // as checkName in the API (VUE-7)
  return;
}
pending.value = true;
nameError.value = null;
errorKey.value = null;
try {
  const saved = props.room
    ? await rooms.rename(props.room.id, trimmed)
    : await rooms.create({ type: type.value, name: trimmed, locale: locale.value });
  emit("update:modelValue", false);
  emit("saved", saved);
} catch (error) {
  if (error instanceof ApiError && error.fields.name) {
    nameError.value = "rooms.form.error.name";
  } else {
    errorKey.value = "rooms.form.error.save"; // 409, 404, other 400s, network (R9)
  }
} finally {
  pending.value = false;
}
```

`MAX_NAME_LENGTH = 60` gets a comment that it is the same as `checkName` in `api/src/validation/households.js`. `errorKey` shows as a `BaseState type="error"` inside the card.

### Step 5. `RoomDeleteDialog.vue`

- Props: `modelValue` and `room` (required). Emits `update:modelValue` and `deleting` (true before the request, false when it fails).
- `count = computed(() => chores.byRoom(props.room.id).length)`. The title is `rooms.delete.title` with `{ name }`; the text is `rooms.delete.message` (plural, n = count); the confirm button is `rooms.delete.confirm` (plural: n = 0 gives "Delete room", N gives "Delete room and N chores") with `color="error"`.
- Cancel comes first in `v-card-actions` with `ref="cancel"`; the dialog has `@after-enter="cancel.$el.focus()"` (R6, see Context).
- `confirm()`:

```javascript
if (pending.value) {
  return;
}
const cascade = count.value > 0;
pending.value = true;
errorKey.value = null;
emit("deleting", true); // before the store drops the room: RoomView must not show not-found
try {
  await rooms.remove(props.room.id, { cascade });
  await router.replace({ name: "rooms" }); // this component may be unmounted by now (R8)
} catch (error) {
  emit("deleting", false); // the room stays
  if (error instanceof ApiError && error.status === 409 && !cascade) {
    await chores.load(); // stale count: the dialog stays open with the cascade wording (R7)
    if (chores.state === "error") {
      errorKey.value = "rooms.delete.error";
    }
  } else {
    errorKey.value = "rooms.delete.error"; // 404, network
  }
} finally {
  pending.value = false;
}
```

### Step 6. RoomView

- `const leaving = ref(false)`. Change `loading` to also be true when `leaving.value && !room.value`, and add `&& !leaving.value` to `notFound`. After a delete the page shows loading until it navigates, never not-found.
- At the top of the `v-else` branch: a `div.d-flex.ga-2.mb-4` with the `rooms.actions.rename` and `rooms.actions.delete` text buttons (`min-height="44"`). Each sets `renameOpen` or `deleteOpen` to true.
- After `</template>` of the last branch, still inside `BasePage`: `<template v-if="room">` with `<RoomFormDialog v-model="renameOpen" :room="room" />` and `<RoomDeleteDialog v-model="deleteOpen" :room="room" @deleting="leaving = $event" />`. Outside the branches, a chores reload (`loading`) keeps them mounted (R7). The title and the chore rows read the stores, so a rename shows at once (R4).

### Step 7. RoomsView

- Add `useRouter` and `const formOpen = ref(false)`. Before the `BaseState v-if … v-else` chain, as its own element, add `<v-btn v-if="rooms.state === 'loaded'" color="primary" min-height="44" class="mb-4">` with `rooms.add` (R2, also with no rooms).
- `<RoomFormDialog v-model="formOpen" @saved="(room) => router.push(\`/rooms/${room.id}\`)" />`. R3's "default chores are listed" has no new code: RoomView's `onMounted` reloads the chores on the new page, and the existing RoomView test ("shows the room's name, appliances and a chore row…") covers that listing.

### Step 8. Translations (VUE-5)

Add the same keys to `rooms/en.json` and `rooms/ro.json`: `add`; `actions.{rename,delete}`; `form.{createTitle,renameTitle,type,name,save,cancel}`; `form.error.{name,save}`; `delete.{title,message,confirm,cancel,error}`. `message` and `confirm` have three plural forms (0 | 1 | n). For example, `confirm` is "Delete room | Delete room and {n} chore | Delete room and {n} chores".

## Interfaces and data

| Screen | Action | Request | Result |
| --- | --- | --- | --- |
| Rooms | Add room → type, name → Save | `POST /api/households/:id/rooms` `{ type, name, locale }` | 201: room added, `/rooms/<id>`; error: message in the dialog |
| Room | Rename → name → Save | `PATCH .../rooms/:roomId` `{ name }` | 200: title and chores' `room.name` updated |
| Room | Delete → confirm | `DELETE .../rooms/:roomId[?cascade=true]` | 204: stores updated, `/rooms`; 409 (plain): chores reloaded, dialog stays open |

Store API: `rooms.create({ type, name, locale })`, `rooms.rename(id, name)`, `rooms.remove(id, { cascade })`, `chores.renameRoom(roomId, name)`, `chores.dropRoom(roomId)`. No data model change, no new dependency.

## Tests

The view specs add `post`, `patch` and `del` to their `vi.mock("@/api/http.js")` (TEST-5). That only extends the existing mock and no existing test changes (TEST-7). Dialogs teleport to `body`: mount with `attachTo: document.body` and query `document.body`. Set the type with `findComponent(VSelect).setValue(...)`.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/__tests__/http.spec.js` | `patch` sends PATCH with a JSON body; `del` sends DELETE and resolves `null` on a 204 | R1 | new |
| T2 | `stores/__tests__/rooms.spec.js` | `create` posts `{ type, name, locale }` and appends the answer | R1, R3 | new |
| T3 | `stores/__tests__/rooms.spec.js` | `rename("kitchen", "Bucătărie mare")` updates `roomById("kitchen").name` and the chores' `room.name` | R1, R4 | new |
| T4 | `stores/__tests__/rooms.spec.js` | `remove(id, { cascade: true })` calls `del(".../rooms/a?cascade=true")` and drops the room and its chores | R1, R8 | new |
| T5 | `views/__tests__/RoomsView.spec.js` | with no rooms, "Add room" shows; picking `bathroom` puts "Bathroom" in the name field | R2 | new |
| T6 | `views/__tests__/RoomsView.spec.js` | Save sends `{ type: "bathroom", name: "Baie", locale: "en" }` (input "  Baie  ") and the route becomes `/rooms/<new id>` | R3 | new |
| T7 | `views/__tests__/RoomsView.spec.js` | a name of spaces shows `form.error.name`; `post` is not called | R5 | new |
| T8 | `views/__tests__/RoomsView.spec.js` | `post` rejects 409: `form.error.save` shows; the store still has the old rooms | R9 | new |
| T9 | `views/__tests__/RoomView.spec.js` | Rename to "Living": `h1` is "Living"; the chores store has `room.name` "Living" | R4 | new |
| T10 | `views/__tests__/RoomView.spec.js` | `patch` rejects 400 `fields.name`: the translated message shows by the field | R5 | new |
| T11 | `views/__tests__/RoomView.spec.js` | room with 1 chore: button text "Delete room and 1 chore"; confirm calls `del` with `?cascade=true`; route `/rooms`, room gone from the store; `h1` is never the not-found title (checks `leaving`) | R6, R8 | new |
| T12 | `views/__tests__/RoomView.spec.js` | room shown with 0 chores; `del` rejects 409 and the reload returns 1 chore: dialog still open with "Delete room and 1 chore", room still in the store, `del` called once | R7 | new |
| — | all existing web specs (RoomView, RoomsView, rooms, chores, http, locales) | unchanged behaviour; `locales.spec` checks the new keys match in ro and en | — | existing |

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`. The API is unchanged, so its suite does not need to run again. Manual checks in task-testing: Cancel has the focus when the delete dialog opens (jsdom runs no transition, so `after-enter` is not unit-tested); the 360 px layout of both dialogs.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | appliance chips stay read-only, no code placeholder (scope) | `appliances-crud-ui` |

## Size

- Production code: about 270 changed lines in 7 files (http 2, rooms store 30, chores store 12, RoomFormDialog 100, RoomDeleteDialog 80, RoomsView 15, RoomView 30), plus about 50 translation lines in 2 files; new runtime dependencies: none
- Increment budget: fits (9 files, under 300 lines); RoomView stays about 115 lines (VUE-1)

## Risks

- The delete dialog is unmounted when the store drops the room: navigation runs from the captured `router` after the `await`, and `pending` is only a local ref, so nothing breaks; T11 checks the route.
- Teleported dialogs and `v-select` in jsdom: query `document.body` and use `setValue` on the component; the existing setup already stubs `ResizeObserver` and `visualViewport`.
- Romanian plurals of 20 and more lack "de" in the new counts too ("20 sarcini"): already TD-rooms-chores-views-F2 (`romanian-plurals`); no new entry.
- The web room-type keys could drift from `catalog.json`: the API would then answer 400 `fields.type`, which shows as the general save error (scope, option chosen).

## Changes since the previous version

None (version 1).
