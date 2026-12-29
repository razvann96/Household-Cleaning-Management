---
task: room-page-checkoff
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Check off a room from the Room page

## Summary

The Room page gets a "Check off room" button that opens the existing `RoomCheckoffDialog` with the room fixed (new optional `roomId` prop: no select, due chores ticked as Done). A save shows Today's snackbar (`TodayNotice`) with counts and Undo; the page refreshes the chores store after a save and after an undo so the rows show their new due state. No API, store-contract or data change.

## Context

- `web/src/components/RoomCheckoffDialog.vue`: holds the picked room in a ref named `roomId`, ticks due chores when it changes, loads the chores at each opening (`chores.load()` sets the state to "loading").
- `web/src/stores/plan.js`: `completeRoom` and `undoAll` tolerate a null plan (`drop` returns early) and call `plan.refresh()`, but never refresh the chores store.
- `web/src/components/TodayNotice.vue`: snackbar with Undo; reports an undo failure through its `message` event; `undoAll` refreshes the plan only.
- `web/src/views/RoomView.vue`: the loading branch is driven by `chores.state`, so a `chores.load()` while the page is shown would blank it (see Risks). Dialogs live outside the state branches.
- `web/src/views/TodayView.vue`: the pattern to copy (`message`, `done`, `snackbar`, `noticeKey`, `onRoomSaved`, household-change watch, D232).
- `web/src/stores/chores.js`: `refresh()` keeps the page mounted and never rejects.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/components/RoomCheckoffDialog.vue` | modify | `roomId` prop: fixed room, select hidden, no reload when loaded |
| 2 | `web/src/components/TodayNotice.vue` | modify | emit `undone` once an Undo has finished (success or failure) |
| 3 | `web/src/views/RoomView.vue` | modify | button, dialog, `TodayNotice`, page alert, chores refresh |
| 4 | `web/src/icons.js` | modify | `UI_ICONS.checkoff` |
| 5 | `web/src/i18n/locales/rooms/en.json`, `ro.json` | modify | `rooms.actions.checkoff` |
| 6 | `web/src/views/__tests__/RoomView.spec.js` | modify | tests T1 to T4 |

## Steps

### Step 1. Dialog: optional `roomId`

- Add `roomId: { type: String, default: null }` to the props. Rename the internal ref `roomId` to `selectedId` (script, `v-model` and the `watch`), so the prop and the ref do not share a name.
- In the opening watch: `selectedId.value = props.roomId`, reset the rest as today, then:

```js
// A fixed room on a loaded list is ticked at once, without a reload (it would blank the Room page).
const tickFixed = () => {
  if (props.roomId && props.modelValue) {
    ticks.value = defaultTicks(roomChores.value);
  }
};
if (props.roomId && chores.state === "loaded") {
  tickFixed();
} else {
  chores.load().then(tickFixed);
}
```

- Template: `<v-select v-if="!roomId" …>`. The empty branch becomes `v-else-if="!rooms.length || (roomId && !roomChores.length)"` (a fixed room without chores shows "No chores yet."). `save()` finds the room by `selectedId`, as before.
- Without `roomId` nothing changes: the select, `watch(selectedId)` and `chores.load()` behave as today (R2, R6).

### Step 2. `TodayNotice`: `undone` event

Add `"undone"` to `defineEmits` and `emit("undone")` in the `finally` of `onUndo`, after `undoing.value = false`. Today does not listen.

### Step 3. `RoomView`

- Import `RoomCheckoffDialog`, `TodayNotice`, `useHouseholdStore`; `plan` is not needed.
- State as on Today: `checkoffOpen`, `message`, `done`, `snackbar`, `noticeKey`.
- Third button in the Rename / Delete row, inside the loaded branch only (R1): `variant="text"`, `min-height="44"`, `:prepend-icon="UI_ICONS.checkoff"`, `data-testid="room-checkoff"`, text `rooms.actions.checkoff`. Add `flex-wrap` to the row so three buttons wrap on a phone.
- Page alert after the button row, as on Today: `v-alert v-if="message"`, `:icon="false"`, `variant="tonal"`, `data-testid="room-message"`, text `{{ t(message.key) }} {{ message.reason && t(message.reason) }}`.
- Inside `<template v-if="room">`: `<RoomCheckoffDialog v-model="checkoffOpen" :room-id="room.id" @saved="onSaved" />` and `<TodayNotice v-model="snackbar" :done="done" :notice-key="noticeKey" @message="(next) => (message = next)" @undone="chores.refresh()" />`. Both stay mounted outside the state branches, so a chores reload does not close them.
- `onSaved(saved)`: `message = null; done = saved; noticeKey += 1; snackbar = true; chores.refresh()` (R3, R5). `completeRoom` has already refreshed the plan; the chores list is this page's data.
- `watch(() => household.currentId, …)`: clear `message` and close the snackbar, as `TodayView` (D232).

### Step 4. Icon and texts

- `icons.js`: import `mdiClipboardCheckOutline` from `@mdi/js`; add `checkoff: mdiClipboardCheckOutline` to `UI_ICONS`.
- `rooms.actions.checkoff`: EN "Check off room", RO "Bifează camera" (match the wording of `today.room.open` in `today/ro.json`). Keep both locale files in the same key order (`locales.spec.js`).

## Interfaces and data

UI only. `RoomCheckoffDialog`: new prop `roomId` (string, optional). `TodayNotice`: new event `undone`. Routes used, unchanged: `POST /households/:h/rooms/:roomId/completions`, `DELETE /households/:h/chores/:choreId/completions/:id`. No data model, configuration or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `RoomView.spec.js` | the button shows on a loaded page; not while loading, on an error or on not-found | R1 | new |
| T2 | `RoomView.spec.js` | open: no select, the room's chores listed, due ones ticked; Save sends one POST for this room and the snackbar reads "<room>: 2 done, 0 skipped"; the chores GET runs again and the ticked row has no Overdue/Today badge | R2, R3, R5 | new |
| T3 | `RoomView.spec.js` | Undo sends one DELETE per completion and the chores are fetched again; with a failing DELETE the page alert `room-message` shows | R4, R5 | new |
| T4 | `TodayView.spec.js` (room check-off block) | select shown, nothing ticked until a room is picked; Save, Undo as before | R2 (no prop), R6 | existing, unmodified |

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`. The API is untouched, so `npm --prefix api test` is not rerun. Manual check: on a Room page open the dialog on a phone width, confirm the three buttons wrap and the page does not flash "loading" on open.

## Placeholders and tech debt

None.

## Size

- Production code: about 50 changed lines in 6 files (RoomView about 30, dialog about 12, TodayNotice 2, icons 2, locales 2); new runtime dependencies: none
- Increment budget: fits

## Risks

- `chores.load()` sets the state to "loading", which would blank the Room page behind the dialog: with a fixed room on a loaded list the dialog skips the load (Step 1); T2 asserts the page stays rendered and `room-checkoff` stays in the DOM.
- Renaming the ref `roomId` to `selectedId` touches the Today flow: T4 (existing Today tests, unmodified) covers it.
- `TodayNotice` gets one event although the scope calls it reused as it is: no behaviour changes, and the alternative (a watch on `plan.plan`) would couple the page to a side effect of the plan fetch.

## Changes since the previous version

Not applicable (version 1).
