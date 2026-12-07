---
task: today-room-checkoff
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Check off a whole room on Today

## Summary

Today gets a "Check off a room" button that opens a new `RoomCheckoffDialog`. The dialog loads the chores store when it opens, lists the rooms that have chores and, for the room picked, every chore with a checkbox (due ones ticked) and a Done/Skip toggle. Save sends one `POST .../rooms/:roomId/completions` through a new plan store action. Today then shows a snackbar with the counts and an Undo that deletes every completion it recorded. A pure `roomCheckoff.js` builds the room list, the default ticks, the body, the minutes check and the notice.

## Context

- `api/src/routes/households.js:359`: the answer is `{ completions, chores, skipped }`, 201, or 200 when nothing was recorded. **`skipped` lists the IDs already recorded today, not the chores with status `skipped`.** The done and skipped counts come from `completions[].status`. Each completion has `id`, `chore.id`, `room` and `status`.
- `api/src/completions.js:68`: `minutes` is split over the `done` chores only. With no Done ticked it is accepted and ignored, so the web sends it only when at least one chore is Done.
- `api/src/validation/completions.js`: minutes are an integer from 0 to 600 (`MAX_MINUTES`); 1 to 100 chores, each ID once; a 400 has `fields.minutes` or `fields.chores`.
- `web/src/stores/plan.js`: `complete`, `undo` (a 404 counts as undone), `drop`, `refresh` (silent, newest answer only, D102).
- `web/src/stores/chores.js`: `load()` makes two GETs (the chores and the household); `byRoom(id)` keeps the API's due order; each chore carries `room: { id, name }` (DATA-8) and `due`.
- `web/src/views/TodayView.vue` (178 lines): one snackbar with Undo (D101, D105); the dialogs sit outside the state branches.
- `PostponeDialog.vue`: the dialog pattern (`modelValue`, a reset on open, 44 px buttons). `ChoreRow.vue:15,51`: the due chip (`v-if="chore.due"`, `DUE_COLORS` with `upcoming`, `rooms.due.*`); `ChoreMoreOptions.vue:87`: a 44 px wrapping `v-btn-toggle`.
- Vuetify sizes a checkbox with `--v-selection-control-size: 40px`, set inside the `vuetify-components` cascade layer (`VSelectionControl.css:37`), so an unlayered scoped rule overrides it.
- Tests: `TodayView.spec.js` and `plan.spec.js` mock `get`, `post` and `del`; `RoomView.spec.js` drives a `v-select` with `findComponent(VSelect).setValue(...)` and routes `get` by path with `mockImplementation` (`:71`).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/roomCheckoff.js` | create | pure helpers: `roomsOf`, `defaultTicks`, `parseMinutes`, `roomBody`, `roomNotice` |
| 2 | `web/src/components/RoomCheckoffDialog.vue` | create | the dialog: loads the chores, room select, rows, minutes, Save, errors |
| 3 | `web/src/stores/plan.js` | modify | `completeRoom(roomId, body)`, `roomPending`, `undoAll(completions)`; shared 404-tolerant delete |
| 4 | `web/src/views/TodayView.vue` | modify | the button, the dialog, the room notice and its Undo |
| 5 | `web/src/i18n/locales/today/en.json` | modify | `today.room.*` texts |
| 6 | `web/src/i18n/locales/today/ro.json` | modify | the same keys in Romanian |
| 7 | `web/src/__tests__/roomCheckoff.spec.js` | create | unit tests T1–T5 |
| 8 | `web/src/stores/__tests__/plan.spec.js` | modify | T6, T7 |
| 9 | `web/src/views/__tests__/TodayView.spec.js` | modify | T8–T12 |

## Steps

### Step 1. Pure helpers (`roomCheckoff.js`)

- `MAX_MINUTES = 600`: the API's limit, with a comment that cites it.
- `roomsOf(chores)` returns `[{ id, name }]`, one entry per `chore.room.id`, sorted by `name` with `localeCompare`. Chores without `room` are ignored.
- `defaultTicks(chores)` returns `{ [id]: "done" }` for each chore whose `due` is `overdue` or `today` (R4). An absent key means unticked.
- `parseMinutes(text)`: trim first; `""` → `{}`; the trimmed text matches `/^\d+$/` and is ≤ `MAX_MINUTES` → `{ value: Number(trimmed) }`; anything else (`"2.5"`, `"-1"`, `"1e2"`, `"abc"`) → `{ error: true }` (R6, VUE-7).
- `roomBody(ticks, minutes)` returns `{ chores: Object.entries(ticks).map(([id, status]) => ({ id, status })) }` and adds `minutes` only when it is defined and some status is `done`, because the API drops it otherwise (R5, R6).
- `roomNotice(room, answer)` returns the key and params of the snackbar text (R8):

```javascript
// `answer.skipped` lists the chores already recorded today, not the Skip status (D79).
export function roomNotice(room, { completions, skipped }) {
  const count = (status) => completions.filter((c) => c.status === status).length;
  const params = {
    room: room.name,
    done: count("done"),
    skipped: count("skipped"),
    already: skipped.length,
  };
  const key = params.already > 0 ? "today.room.noticeAlready" : "today.room.notice";
  return { key, params };
}
```

### Step 2. Plan store (`plan.js`)

Move the body of `undo`'s try/catch into a local `remove(completion)`, which ignores a 404. `undo` keeps its behavior and existing tests: `await remove(completion); await refresh();`. Add:

```javascript
const roomPending = ref(false);
// One room request at a time (R7); null when one is running. The answered chores leave at once (D102).
async function completeRoom(roomId, body) {
  if (roomPending.value) return null;
  roomPending.value = true;
  try {
    const answer = await post(`${householdPath()}/rooms/${roomId}/completions`, body);
    answer.completions.forEach(({ chore }) => drop(chore.id));
    refresh(); // not awaited, as in complete()
    return answer;
  } finally {
    roomPending.value = false;
  }
}
// Sequential: every DELETE is a transaction on the same month's stats document, so parallel ones would contend.
// A failure does not stop the rest (R9); one refresh, then one rejection.
async function undoAll(completions) {
  let failed = false;
  for (const completion of completions) {
    await remove(completion).catch(() => { failed = true; });
  }
  await refresh();
  if (failed) throw new Error("Some completions could not be undone");
}
```

Return `completeRoom`, `roomPending` and `undoAll`. A failed POST rejects with the `ApiError` and changes nothing (R10).

### Step 3. Dialog (`RoomCheckoffDialog.vue`)

The props and emits are `modelValue`, `update:modelValue` and `saved({ room, answer })`. The dialog uses `useChoresStore` and `usePlanStore`. It calls `plan.completeRoom`, a plan store action, so the store still owns the write, the refresh and the request counter; the dialog never sets `plan.plan` (scope constraint). It must await the result to stay open on failure (R10), so the emit-then-close of `PostponeDialog` does not fit.

- Local state: `roomId` (null), `ticks` (`{}`), `minutes` (`""`), `minutesError` (null), `error` (null, a key).
- On open (`watch(modelValue)` → true): reset the state and call `chores.load()`. The load runs on open, never on mount: the dialog is always mounted, and loading at mount would add two GETs to every Today test (TEST-7) (R2).
- `rooms = computed(() => roomsOf(chores.chores))`, `roomChores = computed(() => chores.byRoom(roomId))`. `watch(roomId)` sets `ticks = defaultTicks(roomChores)` and clears the errors (R3, R4).
- Template, in a `v-card` with `max-width="480"`:
  - `chores.state` `loading`/`idle`: `BaseState type="loading"`. `error`: `BaseState type="error"` with `today.room.loadError`, plus a 44 px Retry (`today.retry`, `data-testid="room-retry"`) that calls `chores.load()` (R2). No rooms: `today.room.noRooms`.
  - A `v-select` (`data-testid="room-select"`, label `today.room.room`, items `rooms` as `item-title="name"`, `item-value="id"`).
  - A `ul` of rows (`data-testid="room-chore"`), each `d-flex flex-wrap align-center`, so the toggle wraps under the title at 360 px:
    - a `v-checkbox` with `class="room-check"`, the chore title as its label, so it is named after its chore (R11), `:model-value="id in ticks"` and `hide-details`; unticking deletes the key (R5);
    - a due chip with `v-if="chore.due"` (never-due chores have `due: null`), `ChoreRow`'s `DUE_COLORS` (`overdue`, `today`, `upcoming`) and `rooms.due.*`;
    - on a ticked row, a `v-btn-toggle` as in `ChoreMoreOptions.vue:87`: `mandatory`, `divided`, `variant="outlined"`, `class="flex-wrap h-auto"`, `role="group"`, `aria-label` `today.room.statusLabel` with the title, no `density`; Done (`today.done`) and Skip (`today.actions.skipped`), each `min-height="44"`.
  - 44 px (R11, VUE-6): `h-auto` lets the toggle grow to its 44 px buttons; the checkbox gets a scoped rule, unlayered, so it wins over Vuetify's layered 40 px:

```css
/* 44px touch target (VUE-6): Vuetify's checkbox is 40px. */
.room-check :deep(.v-selection-control) {
  --v-selection-control-size: 44px;
}
```
  - A `v-text-field` (`data-testid="room-minutes"`, `inputmode="numeric"`, label `today.room.minutes`, `:error-messages="minutesError ?? []"`).
  - `v-alert` (`type="error"`, `:icon="false"`, tonal, `data-testid="room-error"`) when `error` is set.
  - Actions: Cancel (`today.room.cancel`) and Save (`data-testid="room-save"`, `:disabled="!Object.keys(ticks).length || plan.roomPending"`, `:loading="plan.roomPending"`) (R7).
- Save:

```javascript
async function save() {
  const parsed = parseMinutes(minutes.value);
  minutesError.value = parsed.error ? t("today.room.minutesRange") : null;
  if (parsed.error) return; // no request (R6, VUE-7)
  error.value = null;
  const room = rooms.value.find(({ id }) => id === roomId.value);
  try {
    const answer = await plan.completeRoom(room.id, roomBody(ticks.value, parsed.value));
    if (!answer) return; // a request is already running (R7)
    emit("saved", { room, answer });
    emit("update:modelValue", false);
  } catch (failure) {
    // The API's text is for developers (VUE-5): its minutes error shows translated by the field.
    if (failure instanceof ApiError && failure.fields?.minutes) {
      minutesError.value = t("today.room.minutesRange");
    } else error.value = "today.room.error.save"; // ticks stay (R10)
  }
}
```

### Step 4. Today (`TodayView.vue`)

- Inside the loaded branch, above the `v-alert` and `v-if="empty"`, add a 44 px tonal button (`today.room.open`, `data-testid="room-open"`) that sets `roomOpen = true` (R1).
- Next to `PostponeDialog`, add `<RoomCheckoffDialog v-model="roomOpen" @saved="onRoomSaved" />`.
- `done` gets a second shape, `{ room, answer }`. `notice` uses `roomNotice(room, answer)` for it, otherwise the existing code. `onRoomSaved(saved)` clears `message`, sets `done`, increments `noticeKey` and opens the snackbar (R8).
- The Undo button is shown only when the room notice has completions (`v-if`); an all-already-recorded 200 has nothing to undo. `onUndo` calls `plan.undoAll(done.answer.completions)` for a room notice and `plan.undo(done.completion)` otherwise. A failure shows the existing `today.error.undo` (R9).
- Expected size: about 200 lines (VUE-1 says "about 200"). The notice text is built in `roomCheckoff.js` to keep the view small.

### Step 5. Texts (R11)

`today.room` in `en.json` and `ro.json`, with the same keys (the existing `locales.spec.js` checks them):

| Key | en | ro |
| --- | --- | --- |
| `open` | Check off a room | Bifează o cameră |
| `title` | Check off a room | Bifează o cameră |
| `room` | Room | Camera |
| `noRooms` | No chores yet. | Nicio treabă încă. |
| `loadError` | The chores could not be loaded. | Treburile nu au putut fi încărcate. |
| `statusLabel` | Status of {title} | Starea pentru {title} |
| `minutes` | Total time (min, optional) | Timp total (min, opțional) |
| `minutesRange` | Give a whole number from 0 to 600. | Scrie un număr întreg de la 0 la 600. |
| `save` / `cancel` | Save / Cancel | Salvează / Renunță |
| `error.save` | The room could not be recorded. Try again. | Camera nu a putut fi înregistrată. Încearcă din nou. |
| `notice` | {room}: {done} done, {skipped} skipped | {room}: făcute: {done}, sărite: {skipped} |
| `noticeAlready` | {room}: {done} done, {skipped} skipped, {already} already recorded today | {room}: făcute: {done}, sărite: {skipped}, deja înregistrate azi: {already} |

The Romanian texts put each label before its number, so they need no plural forms.

## Interfaces and data

- UI: Today → "Check off a room" → dialog (room select, rows, total minutes, Save/Cancel) → snackbar with Undo.
- Store: `plan.completeRoom(roomId, body) → Promise<answer | null>`, `plan.roomPending: boolean`, `plan.undoAll(completions) → Promise<void>` (rejects once if any DELETE failed).
- API: unchanged; it uses `POST /api/households/:householdId/rooms/:roomId/completions` and the existing `DELETE .../chores/:choreId/completions/:completionId`.
- No data model change, configuration or new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `roomCheckoff.spec.js` | `roomsOf` returns Kitchen and Bathroom once each, sorted | R2 | new |
| T2 | `roomCheckoff.spec.js` | `defaultTicks` ticks only the overdue and today chores, as `done` | R4 | new |
| T3 | `roomCheckoff.spec.js` | `roomBody`: A done, B skipped, C unticked → only A and B; `minutes: 45` added; no `minutes` when empty or when nothing is done | R5, R6 | new |
| T4 | `roomCheckoff.spec.js` | `parseMinutes`: `""` → no value, `" 45 "` → 45, `"601"`, `"2.5"` and `"1e2"` → error | R6 | new |
| T5 | `roomCheckoff.spec.js` | `roomNotice`: 3 done, 1 skipped, `skipped: [x]` → `noticeAlready` with 3/1/1; none already → `notice` | R8 | new |
| T6 | `plan.spec.js` | `completeRoom` posts the body to the room path, drops the answered chores, refetches the plan; a second call while the first runs returns null without a POST | R7, R8 | new |
| T7 | `plan.spec.js` | `undoAll` over 3 completions: one DELETE each; a 404 counts as undone; a 500 on the second still deletes the third, refetches once and rejects | R9 | new |
| T8 | `TodayView.spec.js` | on an empty plan, `room-open` opens the dialog; the chores GET returns 5 Kitchen chores (2 assigned to another member, 2 due) → 5 rows, 2 ticked; Save disabled after unticking all; the texts are Romanian (`ro`), and each checkbox is labelled by its title | R1, R3, R4, R7, R11 | new |
| T9 | `TodayView.spec.js` | Save with one Skip and `45` → POST body as expected; the dialog closes, the plan GET runs again, the snackbar shows the counts | R5, R6, R8 | new |
| T10 | `TodayView.spec.js` | Undo on that snackbar → one DELETE per completion, then the plan GET | R9 | new |
| T11 | `TodayView.spec.js` | POST rejects with 500 → the dialog stays open, the ticks are kept, `room-error` shows; a 400 with `fields.minutes` → the error is by the field; `601` → field error and no POST | R6, R10 | new |
| T12 | `TodayView.spec.js` | the chores GET fails → loading error with Retry; Retry loads again | R2 | new |
| — | all existing web tests (`TodayView.spec.js`, `plan.spec.js`, `locales.spec.js`, …) | unchanged; none edited (TEST-7) | — | existing |

T8–T12 route `get` by path with `mockImplementation` (`/plan` → the plan, `/chores` → the chores, the household path → the household), as `RoomView.spec.js:71`, so the order of the plan and chores GETs does not matter. The room is picked with `findComponent(VSelect).setValue("k")`. The dialog content is teleported, so the tests query it through `document.body`.

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint` and `npm --prefix web run build` (no API change; run `npm --prefix api test` once to confirm). Manual check (task-testing): at 360 px in the browser on the emulators, every control is at least 44 px high, nothing scrolls sideways, and the toggle wraps under the title.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

## Size

- Production code: about 290 changed lines in 4 code files (`roomCheckoff.js` ~55, `RoomCheckoffDialog.vue` ~175 with the scoped style, `plan.js` ~35, `TodayView.vue` ~25, with one attribute per line), plus 2 translation files (~20 lines each, JSON). New runtime dependencies: none.
- Increment budget: fits, tight (6 production files; the code alone is under 300 lines, about 325 with the JSON, counted as in today-ui). If development goes past 300 code lines, the scope's split applies: Undo all moves to a follow-up and the room notice shows without Undo (`TODO(TD-today-room-checkoff-1)`).

## Risks

- The API's `skipped` may be mistaken for the Skip status: `roomNotice` and T5 pin it down.
- Parallel DELETEs would contend on the month's stats document: `undoAll` runs them one at a time (at most one room).
- `TodayView.vue` reaches about 200 lines (VUE-1): the notice logic stays in `roomCheckoff.js`; a later Today task moves the snackbar to a component if it grows.
- The chores store is shared with the Room pages: `load()` replaces its list with fresh data of the same household, which those pages reload on every visit anyway.
- The 44 px checkbox relies on Vuetify's CSS variable and layer: the 360 px manual check measures it.

## Changes since the previous version

| Change | Why |
| --- | --- |
| Checkbox: `room-check` class with a scoped `--v-selection-control-size: 44px`; toggle: `ChoreMoreOptions` pattern (`flex-wrap h-auto`, `role="group"`, no density) | C1 (R11, VUE-6) |
| Due chip `v-if="chore.due"`, `ChoreRow`'s `DUE_COLORS` with `upcoming` | suggestions 1, 2 |
| `parseMinutes` tests the trimmed text against `/^\d+$/`; T4 adds `" 45 "` and `"1e2"` | suggestion 3 |
| T8–T12 route `get` by path with `mockImplementation` | suggestion 4 |
| Risks shortened to keep the plan near 200 lines | rule 7 |
