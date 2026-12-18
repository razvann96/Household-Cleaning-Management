---
task: realtime-other-pages
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Live updates on Rooms, Room and All chores

## Summary

Rooms, a Room page and All chores reuse Today's live pattern (D121): two read-only Firestore listeners, here on the household's chores and rooms, refetch from the API about 1 s after a change. The rules open `rooms/*` to members for reading. The rooms and chores stores gain a silent `refresh()`. The composable `livePlan.js` becomes `liveUpdates.js`, with one generic watcher and two thin wrappers. Today's chip moves into a `LiveChip` component that all four pages use. No new dependency.

## Context

- `firestore.rules`: members may read only `chores/*` and `completions/*` (D122). Adding rooms amends D122; the document phase records it as a new decision.
- `web/src/householdListener.js`: `watchHousehold({ householdId, since, onChange, onReady, onError, delay })` uses two listeners, with the first snapshots counting as ready and a 1 s debounce.
- `web/src/livePlan.js`: `useLivePlan()` → `{ status }`. Its watch sources are loaded, `household.currentId`, `plan.plan.day` and the uid, compared one by one (D123, D125).
- `web/src/stores/plan.js`: `refresh()` never rejects, and the `latest` counter keeps only the newest answer (D102). Both stores copy this pattern.
- `web/src/stores/rooms.js`, `chores.js`: `load()` passes through `loading`, and `reset()` is called by `HouseholdSwitcher` (which then goes to Today), `householdExit.js` and `members.js`.
- The dialogs (`RoomFormDialog`, `ApplianceFormDialog`, `ChoreFormDialog`, the delete dialogs) copy their props only when they open, so a refetch that replaces the objects does not reset an open form.
- Room document fields (`name`, `type`, `appliances`, `choreCount`): the API already returns all of them, so the new rule exposes nothing new (unlike D146).
- `TodayView.spec.js` asserts `ro.today.live.on` and `[data-testid="live-chip"]`. For R9, the keys and the test id stay as they are.
- VUE-1 (about 200 lines): `RoomView.vue` is already 206 lines, and `TodayView.vue` is 222 (TD-realtime-today-F2).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `firestore.rules` | modify | `read` on `households/{h}/rooms/{roomId}` for members; header comment names rooms |
| 2 | `web/src/householdListener.js` | modify | option `rooms: true`, which listens to chores and rooms instead of chores and completions |
| 3 | `web/src/livePlan.js` → `web/src/liveUpdates.js` | rename (`git mv`) + modify | generic `useLiveHousehold`, plus `useLivePlan` (unchanged behaviour) and `useLiveLists` |
| 4 | `web/src/stores/rooms.js` | modify | `refresh()`; `load()` and `reset()` bump the request counter |
| 5 | `web/src/stores/chores.js` | modify | the same for the chore list |
| 6 | `web/src/components/LiveChip.vue` | create | the chip: nothing when `off`, "Live" or "Updates paused" |
| 7 | `web/src/views/TodayView.vue` | modify | import from `liveUpdates.js`; the inline chip becomes `<LiveChip>` |
| 8 | `web/src/views/RoomsView.vue` | modify | `useLiveLists` while rooms are loaded; chip |
| 9 | `web/src/views/RoomView.vue` | modify | `useLiveLists` while rooms and chores are loaded; chip |
| 10 | `web/src/views/ChoresView.vue` | modify | `useLiveLists` while chores are loaded; chip |

## Steps

### Step 1. Rules (R1)

After the chores match, add `match /households/{householdId}/rooms/{roomId} { allow read: if isMember(householdId); }`. Change the header comment to "chores, completions and rooms, for the live pages (Today, Rooms, Room, All chores)". Do not add a write rule or a recursive wildcard (SEC-11, SEC-12).

### Step 2. Listener variant (R2)

Add a `rooms = false` parameter to `watchHousehold`. Keep the other parameters, `since` included (Today), and keep the ready count at 2. Update the header comment.

```js
const chores = listen(collection(db, "households", householdId, "chores"));
const other = rooms
  ? collection(db, "households", householdId, "rooms") // Rooms, Room, All chores
  : query(collection(db, "households", householdId, "completions"),
      where("doneAt", ">=", since)); // Today
const unsubscribes = [chores, listen(other)];
```

### Step 3. Silent refresh in the stores (R3)

In `rooms.js`, add `let latest = 0;`. `load()` and `reset()` run `latest += 1` first, so a refetch that started earlier never writes over them.

```js
// After a change elsewhere (the live listeners): never "loading", never rejects; a failure keeps
// the list (KI-realtime-today-2). Only the newest request of a still-loaded store writes.
async function refresh() {
  const householdId = useHouseholdStore().currentId;
  if (state.value !== "loaded" || !householdId) {
    return; // nothing loaded to keep in step (on Rooms, the chores may have failed)
  }
  const request = ++latest;
  try {
    const answer = await get(`/households/${householdId}/rooms`);
    if (request === latest) {
      rooms.value = answer;
    }
  } catch {
    // the list on screen stays; the next visit loads again
  }
}
```

Add the same to `chores.js`, refetching only `GET /households/{h}/chores`. The household document (zone, members) is outside the scope. Export `refresh` from both stores. A household switch calls `reset()`, which bumps `latest`, so an answer for household A cannot land after a switch to B.

### Step 4. Generic composable (R4–R8)

Rename the file: `git mv web/src/livePlan.js web/src/liveUpdates.js`. Move the body of `useLivePlan` into `useLiveHousehold({ loaded, day, onChange })`. The sources are `loaded`, `household.currentId`, `day ?? (() => null)` and the uid. With `day`, the composable calls `watchHousehold({ householdId, since: sinceOf(day), … })` and needs a day. Without it, it calls `watchHousehold({ householdId, rooms: true, … })`. Everything else stays as it is: the status `off`/`live`/`paused`, `onError` → `paused` plus `stopListening()`, `onUnmounted`, and the null-safe `stop?.()`.

```js
export const useLivePlan = () => {
  const plan = usePlanStore();
  return useLiveHousehold({ loaded: () => plan.state === "loaded",
    day: () => plan.plan?.day, onChange: () => plan.refresh() });
};
// Rooms, a Room page and All chores: both lists follow; a store that is not loaded ignores it.
export const useLiveLists = (loaded) => {
  const [rooms, chores] = [useRoomsStore(), useChoresStore()];
  return useLiveHousehold({ loaded, onChange: () => { rooms.refresh(); chores.refresh(); } });
};
```

`liveUpdates.js` imports `rooms.js` and `chores.js`, which import each other but not this file, so there is no new import cycle.

### Step 5. `LiveChip.vue` (R7)

Use `<script setup>` with the prop `status` (`off` | `live` | `paused`, required). The root is Today's current `v-chip`, with `v-if="status !== 'off'"`, the same colours, `data-testid="live-chip"` and the keys `today.live.on` / `today.live.paused`. The margin is not set inside the component: each page passes it as a class, which falls through to the root. Keep Today's comment ("text only, no touch target").

### Step 6. Pages (R4–R7)

- `TodayView.vue`: change the import to `@/liveUpdates.js`, and replace the 10-line `v-chip` with `<LiveChip :status="liveStatus" class="mb-4 mr-2" />` in the same place. The file shrinks by about 8 lines.
- `RoomsView.vue`: `const { status: liveStatus } = useLiveLists(() => rooms.state === "loaded");`. Put `<LiveChip … class="mb-4 mr-2" />` as the first child of `BasePage`, outside the state branches, so it also shows with no rooms (R4).
- `RoomView.vue`: `useLiveLists(() => rooms.state === "loaded" && chores.state === "loaded")`. Put the chip outside the state branches, before `BaseState`, so it also shows on "not found" (R5). That adds about 4 lines (about 210 in total). A room deleted elsewhere disappears from `rooms.rooms`, `notFound` turns true, and the dialogs under `v-if="room"` unmount.
- `ChoresView.vue`: `useLiveLists(() => chores.state === "loaded")`. Put the chip first, outside the branches (empty and no-match too). The URL keeps the sort and filters, and a refetch does not touch them (R6). `rooms.refresh()` is a no-op here unless the rooms store is loaded.

### Step 7. Tests and existing specs

Write the tests below. Only `TodayView.vue` imports `@/livePlan.js`, so the rename touches no other file. The listener starts only for a signed-in uid, so the specs need these changes:

| Spec | Today | Change |
| --- | --- | --- |
| `ChoresView.spec.js` | sets `uid: "u1"`, no listener mock | add `vi.mock("@/householdListener.js")` and `const stop = vi.fn()`, as in `TodayView.spec.js` (TEST-5) |
| `RoomsView.spec.js`, `RoomView.spec.js` | no uid, no listener mock | the same mock, plus `useAuthStore(pinia).user = { uid: "u1" }` in `mountView` |
| `App`, `householdExit`, `sessionExit`, `guard` | mock `@/firebase.js` without `getAppDb` | none if the run stays clean; if a run reports a `watchHousehold` or `getAppDb` error, add the listener mock to that file |
| `HouseholdSwitcher`, `OnboardingView`, `redirect`, `CalendarView` | no uid, or these pages are never mounted | none |

## Interfaces and data

- Firestore rules: `households/{h}/rooms/{roomId}` gets `get` and `list` for members, and no write.
- `watchHousehold({ householdId, since?, rooms?, onChange, onReady?, onError, delay? })`: with `rooms: true` the listeners are chores and rooms; otherwise they are chores and completions since `since`.
- `useLiveHousehold({ loaded, day?, onChange })`, `useLivePlan()`, `useLiveLists(loaded)`: each returns `{ status }`.
- Stores: `rooms.refresh()` and `chores.refresh()` (`Promise<void>`, never reject).
- `LiveChip` prop: `status`.
- There is no data-model, API or configuration change, and no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/firestore-rules-members.test.js` | a seeded room: a member's `getDoc` and list of rooms succeed; a non-member's and a signed-out user's list fail; a member's `setDoc` on a room fails | R1 | new |
| T2 | `web/src/__tests__/householdListener.spec.js` | `rooms: true` targets `households/h1/chores` and `households/h1/rooms` (no filter); `onReady` once after both first snapshots; a burst on both runs `onChange` once after 1000 ms | R2 | new |
| T3 | `web/src/stores/__tests__/rooms.spec.js` | a loaded store: `refresh()` replaces the list, `state` stays `loaded` throughout; a rejected GET leaves the list and does not reject; after `reset()` a pending answer writes nothing | R3 | new |
| T4 | `web/src/stores/__tests__/chores.spec.js` | the same for the chore list (only the chores GET is called) | R3 | new |
| T5 | `web/src/views/__tests__/RoomsView.spec.js` | after load, `watchHousehold` is called with `{ householdId: "h1", rooms: true }`; `onChange` with a new room in the answer adds its card without a spinner; `onReady` → chip "Live"; `onError` → "Updates paused" and `stop` called; unmount → `stop` | R4, R7, R8 | new |
| T6 | `web/src/views/__tests__/RoomsView.spec.js` | `rooms.reset()` (household switch) stops the listener, and the next load starts one for the new household ID | R8 | new |
| T7 | `web/src/views/__tests__/RoomView.spec.js` | `onReady` → chip "Live"; `onChange` with a renamed chore shows the new title; a second `onChange` without the room shows "not found" | R5, R7 | new |
| T8 | `web/src/views/__tests__/ChoresView.spec.js` | at `/chores?room=…`, `onChange` with an edited chore updates the row; the route query stays unchanged; chip "Live" after `onReady` | R6, R7 | new |
| T9 | `web/src/views/__tests__/TodayView.spec.js`, `householdListener.spec.js` | Today's live tests and the existing listener tests, unchanged | R9 | existing |

Commands: install (no new packages), then `test`, `lint` and `build` from `AGENTS.md`. Every test passes, and lint reports nothing. Also run `e2e`: the smoke journey opens `/rooms`, and it is the only automated run where the real listener, the rules emulator and the page meet. It must pass, with the chip showing on Rooms. Manual check in task-testing: with the emulators running, open Rooms in two sessions; adding a room in one shows its card in the other within about 2 s.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| None | | |

`RoomView.vue` grows to about 210 lines (VUE-1, about 200). It gets a `tech-debt.md` entry, which a later split of the appliance chips into a component removes.

## Size

- Production code: about 110 changed lines in 10 files (rules about 4, listener about 8, composable about 25, stores about 40, chip about 25, views about 8 net); no new runtime dependencies.
- Increment budget: fits, at the 10-file limit. If development needs an eleventh file, R6 (All chores) moves to a follow-up, as the scope says.

## Risks

- Other specs start real listeners: Step 7 adds the mock wherever a view loads with a signed-in user.
- `rooms.addAppliance` calls `chores.load()`, so the Room page's listeners restart and the chip blinks off and back to Live. This is accepted, because Today does the same on `load()`.
- An own write echoes back as a refetch about 1 s later. A refetch already in flight when a local write runs can land after it and briefly drop the written room or chore: unlike Today, whose writes call `refresh()` and so bump the counter, the store mutators do not bump `latest`. The write's own snapshot triggers another refetch about 1 s later, which corrects it. This is accepted, so that each mutator does not need a counter bump.
- The chip keys stay under `today.live.*` while three other pages use them, so that R9's Today tests stay unchanged. This is accepted; it is noted for the document phase.
- In production, the rules must be deployed (KI-realtime-today-1); until then, all four pages show "Updates paused".
