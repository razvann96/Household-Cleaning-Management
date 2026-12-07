---
task: chores-crud-ui
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Add and edit a chore (core fields)

## Summary

The Room page gets a chores section component (`RoomChores.vue`) with an "Add chore" button, the chore rows (each with an Edit action and a repeat text for every type) and one `ChoreFormDialog.vue` for add and edit. A pure helper (`choreForm.js`) holds the API's checks, the POST body and the PATCH diff. The chores store gains `members`, `create` and `update` (placing the answered chore in due order); the rooms store gains a chore count bump. `RoomView.vue` shrinks below 200 lines (VUE-1).

## Context

- `api/src/validation/chores.js`: title trimmed 1–80; `recurrence` elastic `everyDays` integer 1–365, `once`, or `fixed`; `minutes` integer 1–240; `assignee` null or a key of `members` (`Object.hasOwn`). PATCH checks only the fields present.
- `api/src/routes/households.js:465-560`: POST 201 / PATCH 200 answer the chore with `due`; 409 at 400 chores; 404 chore; 400 `fields` (also `roomId`, `body`). `GET /households/:id` answers the household with `members` (uid → `{ name, role }`).
- `api/src/db/households.js:751` `byNextDueAt`: by `nextDueAt`, `null` last, ties keep order (D28).
- `web/src/components/ApplianceFormDialog.vue`: the dialog pattern to follow (D88): reset on open, `pending` guard, translated field messages, general `BaseState` error.
- `web/src/stores/chores.js` already requests `GET /households/:id` (time zone); `rooms.js` imports `chores.js`.
- Vuetify 4.3.6 `VSelect` renders an item whose `value` is `null` as selected when the model is `null` (`lib/composables/list-items.js:100`), so the shared pool is `{ value: null }`, no sentinel.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/choreForm.js` | create | pure helper: form from a chore, checks (VUE-7), POST body, PATCH diff |
| 2 | `web/src/components/ChoreFormDialog.vue` | create | add/edit dialog for the core fields |
| 3 | `web/src/components/RoomChores.vue` | create | chores section of the Room page: heading, Add, rows, dialog |
| 4 | `web/src/components/ChoreRow.vue` | modify | repeat text for once and fixed (R8), Edit button emitting `edit` (R4) |
| 5 | `web/src/stores/chores.js` | modify | `members`, `create`, `update`, due-order placement |
| 6 | `web/src/stores/rooms.js` | modify | `countChores(roomId, delta)` |
| 7 | `web/src/views/RoomView.vue` | modify | replace the chores section with `<RoomChores :room="room" />` (R9) |
| 8–9 | `web/src/i18n/locales/rooms/{ro,en}.json` | modify | new `rooms.chore.*` keys, same keys in both (VUE-5) |

## Steps

### Step 1. Helper `web/src/choreForm.js`

- `toForm(chore)`: `null` → `{ title: "", repeat: "elastic", everyDays: "7", minutes: "15", assignee: null }` (R1); a chore → `repeat` = its `recurrence.type`, `everyDays` = `String(everyDays ?? 7)`, `minutes` as a string, `assignee ?? null`. Numbers are strings because `v-text-field type="number"` gives strings; no clamping control, so 0 and 241 reach the check (R2).
- `checkForm(form, members)` returns `{ field: translationKey }`, empty when valid; `newChoreBody(roomId, form)` returns exactly `{ title, roomId, recurrence, minutes, assignee }` with `assignee: null` explicit (R3); `choreChanges(chore, form)` returns only the changed core fields, never `recurrence` for a fixed chore (R5, R6).

```javascript
const inRange = (text, min, max) => {
  const n = Number(text);
  return String(text).trim() !== "" && Number.isInteger(n) && n >= min && n <= max;
};
// The same rules as api/src/validation/chores.js (VUE-7); `fixed` is never edited here (R6).
export function checkForm(form, members) {
  const errors = {};
  const title = form.title.trim();
  if (title.length < 1 || title.length > 80) errors.title = ERROR.title;
  if (form.repeat === "elastic" && !inRange(form.everyDays, 1, 365)) errors.everyDays = ERROR.everyDays;
  if (!inRange(form.minutes, 1, 240)) errors.minutes = ERROR.minutes;
  if (form.assignee !== null && !Object.hasOwn(members, form.assignee)) errors.assignee = ERROR.assignee;
  return errors;
}
export function choreChanges(chore, form) {
  const next = newChoreBody(chore.room.id, form);
  const changes = {};
  if (next.title !== chore.title) changes.title = next.title;
  const old = chore.recurrence;
  if (old?.type !== "fixed" && (next.recurrence.type !== old?.type || next.recurrence.everyDays !== old?.everyDays)) changes.recurrence = next.recurrence;
  if (next.minutes !== chore.minutes) changes.minutes = next.minutes;
  if (next.assignee !== (chore.assignee ?? null)) changes.assignee = next.assignee;
  return changes;
}
```

`ERROR` maps each field to `rooms.chore.form.error.<field>`; `recurrence` is `{ type: "once" }` or `{ type: "elastic", everyDays: Number(form.everyDays) }`. Lines over 80 characters are wrapped by Prettier.

### Step 2. Stores

`chores.js`: add `members = ref({})`, set in `load()` from `household.members ?? {}` (test mocks answer only `timezone`), cleared in `reset()`; `choresPath()` as `roomsPath` in `rooms.js`. `useRoomsStore()` is called inside `create`, never at setup level (the two stores import each other).

```javascript
// As byNextDueAt in api/src/db/households.js (D28); `== null` also covers fixtures without the field.
function dueOrder(a, b) {
  if (a.nextDueAt == null || b.nextDueAt == null) {
    return (a.nextDueAt == null) - (b.nextDueAt == null); // never-due last
  }
  return a.nextDueAt < b.nextDueAt ? -1 : a.nextDueAt > b.nextDueAt ? 1 : 0;
}
// The answered chore replaces its old copy at its due position; sort is stable, so ties keep their order.
function place(chore) {
  chores.value = [...chores.value.filter((old) => old.id !== chore.id), chore].sort(dueOrder);
}
async function create(body) {
  const chore = await post(choresPath(), body);
  place(chore);
  useRoomsStore().countChores(chore.room.id, 1); // the Rooms card (R3)
  return chore;
}
async function update(id, changes) {
  const chore = await patch(`${choresPath()}/${id}`, changes);
  place(chore); // an edit can move nextDueAt (D71), so never in place (R5)
  return chore;
}
```

`rooms.js`: `countChores(roomId, delta)` maps the room to `{ ...room, choreCount: (room.choreCount ?? 0) + delta }`. The writes reject with the `ApiError` and change nothing on failure (R7).

### Step 3. `ChoreRow.vue`

- `recurrence` computed: elastic as today; `once` → `t("rooms.chore.once")`; `fixed` → `t("rooms.chore.fixed")`; other → `null` (R8). Remove the stale comment (TD-rooms-chores-views-3).
- Add a `v-btn variant="text" min-height="44"` "Edit" with `:aria-label="t('rooms.chore.editLabel', { title })"`, `data-testid="edit-chore"`, emitting `edit` (`defineEmits(["edit"])`) (R4).

### Step 4. `ChoreFormDialog.vue`

Props `modelValue`, `room`, `chore` (null = add). State: `form` (from `toForm` on each open, as `ApplianceFormDialog`'s watch), `errors` (`{}`), `errorKey`, `pending`. Template (`v-dialog max-width="480"`, `v-card`, `v-form @submit.prevent`):

- title `v-text-field` (autofocus, `data-testid="chore-title"`);
- repeat: for a fixed chore a read-only text `t("rooms.chore.fixed")` (`data-testid="chore-fixed"`); else a mandatory `v-btn-toggle` (Every N days / One-off, 44 px, `chore-repeat-elastic` / `chore-repeat-once`) and, when elastic, a `type="number"` days field (`chore-days`);
- minutes `type="number"` field (`chore-minutes`);
- assignee `v-select` (`chore-assignee`): `{ value: null, title: t("rooms.chore.form.pool") }` then the members sorted by name (`localeCompare`);
- each field shows `errors[field]` translated; `BaseState type="error"` for `errorKey`; Cancel and Save (`chore-save`, `:loading="pending"`).

```javascript
const API_FIELDS = { title: "title", recurrence: "everyDays", minutes: "minutes", assignee: "assignee" };
async function submit() {
  if (pending.value) return; // Enter submits again while saving (one request at a time, R7)
  errors.value = checkForm(form.value, chores.members);
  if (Object.keys(errors.value).length) return; // no request (R2)
  const body = props.chore ? choreChanges(props.chore, form.value) : newChoreBody(props.room.id, form.value);
  if (props.chore && !Object.keys(body).length) return close(); // nothing changed (R5)
  pending.value = true;
  errorKey.value = null;
  try {
    await (props.chore ? chores.update(props.chore.id, body) : chores.create(body));
    close();
  } catch (error) {
    const named = Object.keys(error instanceof ApiError ? error.fields : {}).filter((key) => API_FIELDS[key]);
    // The API's text is developer text (VUE-5); roomId, body, 409, 404 and network get the general message.
    if (named.length) errors.value = Object.fromEntries(named.map((key) => [API_FIELDS[key], ERROR[API_FIELDS[key]]]));
    else errorKey.value = "rooms.chore.form.error.save";
  } finally { pending.value = false; }
}
```

`ERROR` is exported from `choreForm.js`.

### Step 5. `RoomChores.vue` and `RoomView.vue`

`RoomChores.vue` (prop `room`): moves the heading, list and empty text from `RoomView.vue:160-169` here; adds a `v-btn variant="tonal" min-height="44"` "Add chore" (`data-testid="add-chore"`) shown with and without chores (R1); each `ChoreRow @edit="openForm(chore)"`; one always-mounted `ChoreFormDialog v-model="formOpen" :room :chore="selected"`. `RoomView.vue`: import `RoomChores` instead of `ChoreRow`; the `v-else` branch ends with `<RoomChores :room="room" />` (R9).

### Step 6. Locales (`ro` default, `en`)

Under `rooms.chore`: `once`, `fixed`, `edit`, `editLabel`, `add`, and `form.{ addTitle, editTitle, title, repeatElastic, repeatOnce, everyDays, minutes, assignee, pool, error.{ title, everyDays, minutes, assignee, save } }`. Messages name the ranges ("1–80 characters", "1–365", "1–240").

## Interfaces and data

- UI: Room page → "Add chore" opens the dialog (add); a row's "Edit" opens it prefilled (edit). Save / Cancel.
- HTTP (existing, unchanged): `POST /api/households/:householdId/chores` `{ title, roomId, recurrence, minutes, assignee }` → 201 chore; `PATCH .../chores/:choreId` with the changed subset → 200 chore.
- Stores: `chores.members`, `chores.create(body)`, `chores.update(id, changes)`, `rooms.countChores(roomId, delta)`.
- No data model change, no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/choreForm.spec.js` | `checkForm` gives title, everyDays and minutes errors for `""`, `"0"`, `"241"`; an unknown assignee errs; valid input gives `{}` | R2 | new |
| T2 | same | `newChoreBody` has exactly the five fields with `assignee: null`; `choreChanges` gives `{ minutes }` for a minutes change, `{}` for none, no `recurrence` for a fixed chore | R3, R5, R6 | new |
| T3 | `web/src/stores/__tests__/chores.spec.js` | `create` places the answered chore by `nextDueAt` (never-due last) and bumps the room's `choreCount`; `update` moves an edited chore to its new position | R3, R5 | new |
| T4 | `web/src/views/__tests__/RoomView.spec.js` | room with 0 chores: Add chore shows; the dialog opens with every 7 days, 15 min, Shared pool | R1 | new |
| T5 | same | valid add: one POST with exactly the five fields, dialog closes, the row shows with its badge, `rooms.roomById("a").choreCount` + 1 | R3 | new |
| T6 | same | empty title: the message next to the title, no POST | R2 | new |
| T7 | same | Edit prefills the values; changing minutes sends PATCH `{ minutes }` and the row shows the answer; Save without change sends nothing | R4, R5 | new |
| T8 | same | fixed chore: repeat read-only, a title change sends PATCH `{ title }` | R6 | new |
| T9 | same | POST answered 409: general message, dialog open, list and `choreCount` unchanged; PATCH answered 400 `fields.minutes`: message next to minutes | R7 | new |
| T10 | `web/src/components/__tests__/ChoreRow.spec.js` | once → "One-off", fixed → "On fixed days" | R8 | modified: "shows no recurrence text for a recurrence that is not elastic" is replaced, because R8 changes that requirement (TEST-7) |

`mockApi` in `RoomView.spec.js` answers the household with `members` too; the existing tests stay unchanged otherwise.

Commands: test and lint from `AGENTS.md` (`npm --prefix api test && npm --prefix web run test:unit -- --run`, `npm --prefix api run lint && npm --prefix web run lint`), `npm --prefix web run build`. R9 check: `(Get-Content web/src/views/RoomView.vue).Count` → at most about 200 (expected about 195).

## Placeholders and tech debt

No new placeholders: fields left out keep the API defaults or their stored values.

| Placeholder | Why | Removed by |
| --- | --- | --- |
| — (TD-rooms-chores-views-3 partly resolved: fixed rules show a generic text) | the rule's own text needs a rule formatter | `chores-fixed-rule-form` |
| — (TD-appliance-delete-ui-F1 resolved by R9) | — | this task |

## Size

- Counting: added and changed lines; lines moved verbatim from `RoomView.vue` count once (in `RoomChores.vue`). Estimate: `choreForm.js` ~65, `ChoreFormDialog.vue` ~150, `RoomChores.vue` ~45, `ChoreRow.vue` +18, `chores.js` +35, `rooms.js` +8, `RoomView.vue` ~5 → about 325 lines of code in 7 files, plus about 25 lines in each of the 2 locale files (9 files).
- Increment budget: at the edge of "about 300" (code ~8 % over), within 10 files; no new runtime dependency. If the dialog grows past about 160 lines, move the members' item list into `choreForm.js` (`assigneeItems(members)`).

## Risks

- The dialog lives in `RoomChores`, inside RoomView's `v-else` branch, unlike the room and appliance dialogs: safe because a chore save never reloads the chores store; only an appliance add or a 409 reload does, and the chore dialog is not open then.
- An assignee who left the household (no `members` entry) shows as a raw uid and fails the check on any save: not reachable before `household-invites`; noted in `dev-log.md` if met.
- `rooms.js` ↔ `chores.js` import each other: ESM cycles are safe while each store is used only inside actions; T3 and T5 exercise it.
- `type="number"` fields give strings (or `""`): the helper always converts with `Number` and checks `Number.isInteger`.

## Changes since the previous version

—
