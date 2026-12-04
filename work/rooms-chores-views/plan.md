---
task: rooms-chores-views
artifact: plan
version: 3
scope_version: 1
answers_critique_round: 2
---

# Plan: Rooms page and Room page

## Summary

The chores route of the API adds `due` to every chore (R1). In the web app, a config module gives the household ID from `VITE_DEMO_HOUSEHOLD_ID` (R2); two Pinia setup stores load rooms and chores through `api/http.js` (R3, R4); `/rooms` and a new `/rooms/:roomId` show them as read-only pages with loading, empty, error and not-found states (R5–R8). The room page takes the room from the rooms list (one request shared with `/rooms`), so an unknown room is simply a room missing from the list.

## Context

- `api/src/routes/households.js`: the chores route already computes `dueState` for the `?due=` filter; the `due` field reuses it. `dueState(null-date)` is not safe: it needs the `nextDueAt !== null` guard the route already has.
- `web/src/api/http.js`: `get` and `ApiError { status }`. `BaseState` (`loading`/`empty`/`error`, optional `message`) and `BasePage` exist.
- `web/src/__tests__/App.spec.js` mounts the app with `[createAppI18n, createAppVuetify, router]`, no Pinia, and mocks `@/api/http.js` as `{ get: vi.fn() }` (no `ApiError`). Once `/rooms` renders `RoomsView`, the stores need Pinia and the stores' `ApiError` import needs the mock to keep it, so this file changes (TEST-7). The file must not depend on the machine: Vite loads the git-ignored `web/.env.local` in every mode, including `test`, so a developer who has set `VITE_DEMO_HOUSEHOLD_ID` would reach `get` (a `vi.fn()` that returns `undefined` after `vi.resetAllMocks()`). The file therefore mocks `@/config.js` with `getHouseholdId: () => null`; the rooms store then goes to `error` without calling `get`, and the page keeps its `<h1>` (`pages.rooms.title`), so the assertions hold (round-2 C1).
- Stored room `appliances` has no fixed shape yet (the read-api test stores strings; the architecture says "type and name"). The page accepts both: a string, or `{ type, name }` (`rooms-write-api` fixes the shape).
- Locales: one folder per feature, one top-level key (`rooms`), same keys in ro and en (VUE-5, D16); catalog keys are translated through `catalog.roomTypes.*` and `catalog.appliances.*` (D26).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/routes/households.js` | modify | add `due` to every chore of the list route |
| 2 | `api/test/households.test.js` | modify | one test for `due` (R1) |
| 3 | `web/.env.example` | create | document `VITE_DEMO_HOUSEHOLD_ID` |
| 4 | `web/src/config.js` | create | `getHouseholdId(env)`; `TODO(TD-rooms-chores-views-1)` |
| 5 | `web/src/stores/rooms.js` | create | rooms store: `rooms`, `state`, `errorStatus`, `load` |
| 6 | `web/src/stores/chores.js` | create | chores store: `chores`, `timezone`, `state`, `load`, `byRoom` |
| 7 | `web/src/components/ChoreRow.vue` | create | one chore: title, minutes, effort, recurrence, last done, due badge |
| 8 | `web/src/views/RoomsView.vue` | create | card per room, with the states |
| 9 | `web/src/views/RoomView.vue` | create | one room: appliances and chores, with the states |
| 10 | `web/src/router/index.js` | modify | `/rooms` and `/rooms/:roomId` use the new views (lazy) |
| 11 | `web/src/i18n/locales/rooms/{ro,en}.json` | create | texts of both pages (data files) |
| 12 | `web/src/__tests__/App.spec.js` | modify | add `createPinia()` to `mountApp`; mock `@/api/http.js` with `importOriginal` so `ApiError` stays; mock `@/config.js` (`getHouseholdId: () => null`) so the result does not depend on `.env.local` (C1) |
| 13 | `web/src/views/PlaceholderView.vue` | modify | one line: the `TODO(TD-web-layout-shell-1)` comment loses Rooms (S2) |
| 14 | `web/src/__tests__/config.spec.js`, `stores/__tests__/`, `components/__tests__/ChoreRow.spec.js`, `views/__tests__/` | create | tests (see Tests) |

`PlaceholderView.vue` stays for Today and History; `TD-web-layout-shell-1` in `docs/TECH_DEBT.md` loses Rooms in `task-doc-updates`.

## Steps

### Step 1. API: `due` on each chore (R1)

In the list route, compute `due` once per chore, then filter on it; the response is the mapped list. The `?due=` filter keeps its behaviour and its 400.

```javascript
const today = now();
let chores = (await householdStore.listChores(req.params.householdId)).map(
  (chore) => ({
    ...chore,
    due:
      chore.nextDueAt === null
        ? null
        : dueState(new Date(chore.nextDueAt), today, timezone),
  }),
);
if (typeof roomId === "string") {
  chores = chores.filter((chore) => chore.room?.id === roomId);
}
if (due !== undefined) {
  chores = chores.filter((chore) => chore.due === due);
}
res.json(chores);
```

### Step 2. Config module (R2)

`getHouseholdId(env = import.meta.env)` returns `env.VITE_DEMO_HOUSEHOLD_ID` trimmed, or `null` when missing, not a string or blank. Comment: `// TODO(TD-rooms-chores-views-1): the household comes from the signed-in user (onboarding-ui, auth-web-google).` `web/.env.example` holds `VITE_DEMO_HOUSEHOLD_ID=` with a one-line comment (the ID of a household entered by hand in the emulator until `seed-data`). `.env.local` is already ignored.

### Step 3. Rooms store (R3)

Setup store `useRoomsStore` (VUE-2). `state` is `"idle"` (initial), `"loading"`, `"loaded"` or `"error"`; `errorStatus` is the `ApiError` status, or `null` for any other failure. `load()` reads the ID from `getHouseholdId()`; with `null` it sets `error` and calls no API. The page reads and the store writes (VUE-2); the stores never import a view.

```javascript
async function load() {
  const householdId = getHouseholdId();
  if (!householdId) return fail(null);
  state.value = "loading";
  try {
    rooms.value = await get(`/households/${householdId}/rooms`);
    state.value = "loaded";
  } catch (error) {
    fail(error instanceof ApiError ? error.status : null);
  }
}
```

`fail(status)` sets `state = "error"` and `errorStatus`. A getter `roomById(id)` returns the room or `undefined`.

### Step 4. Chores store (R4)

`useChoresStore`: `load()` fetches `/households/:id/chores` and `/households/:id` (for `timezone`) with `Promise.all`, one request each, same states and error handling as Step 3. `byRoom(roomId)` returns `chores.filter(c => c.room?.id === roomId)`, keeping the API's due order. A failed household request is an error of the whole load (the dates need the zone). `load()` runs on every `RoomView` mount (fresh data); no caching (S4); `RoomsView` loads only the rooms store, and its chore counts come from `chores.byRoom(room.id).length` once the chores store is loaded, else the chore count is omitted.

### Step 5. Components

`ChoreRow.vue` (props `chore`, `timezone`), one `<li>`:

- title as stored; `rooms.chore.minutes` ("{n} min"); `rooms.chore.effort` ("Effort {n}/3");
- recurrence only for `recurrence?.type === "elastic"`: `rooms.chore.every` with `interval` from `new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" }).format(everyDays)`. This gives "30 de zile" and "30 days" without plural rules; other types show nothing (scope);
- last done: `rooms.chore.lastDone` with `Intl.DateTimeFormat(locale, { timeZone, dateStyle: "medium" })`, or `rooms.chore.neverDone` when `lastDoneAt` is `null`;
- badge: `<v-chip>` with `rooms.due.<value>` only when `due` is not `null`; the text, not the colour, carries the meaning (overdue `error`, today `warning`, upcoming default).

Both views treat `idle` as `loading` (`const loading = computed(() => state === 'idle' || state === 'loading')`), because the first render runs before `onMounted` calls `load()`; the not-found and content branches run only when the stores they read are `loaded` (C2).

`RoomsView.vue`: `onMounted` loads the rooms and chores stores (the card chore counts need the chores). `BasePage` titled `pages.rooms.title`; states: `loading` (rooms `idle` or `loading`) → `BaseState loading`; rooms `error` → `BaseState error` with `rooms.error.load` (never `error.message`, VUE-5); rooms `loaded` and empty → `BaseState empty` with `rooms.empty`. Otherwise a `v-row` of `v-col` (`cols=12 sm=6 md=4`) with a `v-card :to` per room: name, `catalog.roomTypes.<type>` (falls back to the stored type when the key is missing, via `te`), `rooms.card.appliances` and `rooms.card.chores` counts (`appliances.length`, `chores.byRoom(room.id).length`, plural `a | b`). A chores `error` or pending state does not block the cards: the chore count shows only when the chores store is `loaded`, so a pending request never flashes "0 chores" (S2); the room list is the page's content. The card is a link, so it is at least 44 px high (VUE-6).

`RoomView.vue`: `onMounted` loads both stores in parallel (the room's existence is known only after the rooms load, and one extra chores request is cheap). Title `room.name`, or `rooms.notFound.title` when missing. States, in order: either store `idle` or `loading` → loading; either `error` → error (`rooms.error.load`); both `loaded` and `roomById(route.params.roomId)` missing → `BaseState empty` with `rooms.notFound.message` plus `v-btn to="/rooms"` (`rooms.notFound.back`). Otherwise the appliances (chips, `catalog.appliances.<type>` or the stored name; or `rooms.noAppliances`) and a `<ul>` of `ChoreRow`s from `chores.byRoom(id)`, or `rooms.noChores`.

If either component passes about 150 lines, move the markup to a child (VUE-1).

### Step 6. Router and texts

Both routes point to `() => import("../views/RoomsView.vue")` and `RoomView.vue`; `/rooms/:roomId` is named `room`. The navigation item Rooms already links `/rooms`; check in the browser that it is highlighted on `/rooms/:roomId` (Vuetify list items with `to` match the route prefix). If it is not, note it in `dev-log.md` as a known issue instead of changing `AppNavigation`.

Create `locales/rooms/{ro,en}.json` with the keys used above under `rooms`: `error.load`, `empty`, `noAppliances`, `noChores`, `card.appliances`, `card.chores`, `chore.minutes|effort|every|lastDone|neverDone`, `due.overdue|today|upcoming`, `notFound.title|message|back`, `sections.appliances|chores`. The glob in `i18n/index.js` picks them up with no code change.

## Interfaces and data

- `GET /api/households/:householdId/chores`: each item gains `due: "overdue" | "today" | "upcoming" | null`. Existing fields, order, filters and errors are unchanged. `docs/ARCHITECTURE.md` and `README.md` are updated in `task-doc-updates`.
- Routes: `/rooms` (list), `/rooms/:roomId` (read-only room). Config: `VITE_DEMO_HOUSEHOLD_ID` in `web/.env.local`.
- No data model change, no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/households.test.js` | the list carries `overdue`, `today`, `upcoming` and `null` (same seed and clock as the `due` filter test) | R1 | new |
| T2 | `web/src/__tests__/config.spec.js` | returns the trimmed value; `null` when unset or blank | R2 | new |
| T3 | `web/src/stores/__tests__/rooms.spec.js` | fake `get`: two rooms give `loaded`; an `ApiError(500)` gives `error` and status 500; no household ID gives `error` and no call | R3 | new |
| T4 | `web/src/stores/__tests__/chores.spec.js` | chores of rooms a and b: `byRoom("a")` returns only a, in order; `timezone` is stored | R4 | new |
| T5 | `web/src/views/__tests__/RoomsView.spec.js` | two cards with name, translated type, counts and `href` to `/rooms/:id`; first render and pending request show loading and throw nothing (`idle` is loading); empty list shows empty; 500 shows the translated error and not `error.message` | R5, R7 | new |
| T6 | `web/src/views/__tests__/RoomView.spec.js` | overdue chore row (title, minutes, effort, "every 7 days", date, "Overdue"); first render with a pending request shows loading and does not throw; unknown room shows not-found with a link to `/rooms` | R6, R7 | new |
| T7 | `web/src/components/__tests__/ChoreRow.spec.js` | `lastDoneAt: null` and `due: null` show "never done" and no badge; a non-`elastic` recurrence shows no recurrence text | R8 | new |
| T8 | `web/src/i18n/__tests__/locales.spec.js` | the `rooms` files have the same keys in both languages | R8 | existing (covers the new files) |
| T9 | `web/src/__tests__/App.spec.js`, rest of `api/test/` | shell, navigation and the other routes still pass | all | existing, adjusted (App.spec: Pinia plugin, an `http.js` mock that keeps `ApiError`, and a `config.js` mock returning `null`); API tests unchanged |

The store and view tests (T3, T5, T6) use the same partial mock, `vi.mock("@/api/http.js", async (importOriginal) => ({ ...(await importOriginal()), get: vi.fn() }))`, so `ApiError` stays real, and mock `@/config.js` (`getHouseholdId` returns a fixed ID, or `null` in the no-ID test of T3), so no test reads `.env.local`. They set a Pinia with `createPinia()` per test (TEST-4) and use a memory-history router with the real route table.

Commands: `npm --prefix api test`, `npm --prefix web run test:unit -- --run`, `npm --prefix api run lint && npm --prefix web run lint`, `npm --prefix web run build`.

Manual check (no automatic test; needs the emulators and both dev servers): enter a household with two rooms and a few chores by hand in the emulator UI (`:4000`), put its ID in `web/.env.local`, open `/rooms` and a room in both languages, a missing ID (`/rooms/x`) and with the API stopped. Run `npm --prefix web run test:unit -- --run` once more with the variable set in `web/.env.local` and record the result in `dev-log.md`: it must pass (S1). Expected: cards, rows with badges, the not-found state, the error state, and the Rooms navigation item highlighted and bold on a room (the scoped `.nav-link[aria-current="page"]` rule may bold only an exact match: if the bold is missing, record it in `dev-log.md`, S3).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| `getHouseholdId()` reads `VITE_DEMO_HOUSEHOLD_ID` (`TD-rooms-chores-views-1`) | no sign-in and no household choice yet | `auth-web-google` and `onboarding-ui` |
| Appliance entries read as a string or `{ type, name }` | the stored shape is not fixed | `rooms-write-api` |
| Recurrence text for `elastic` only | only elastic exists in the data | `chores-crud-ui` |

`tech-debt.md` of the task records the first one; the others are recorded there too, without a `TODO` ID in code except the first.

## Size

- Production code: about 300 changed lines in 8 code files (route, config, two stores, `ChoreRow`, two views, router) plus a one-line comment change in `PlaceholderView.vue`, and two translation files and `.env.example` (data and configuration, about 70 lines); new runtime dependencies: none. The developer reports the real file and line counts in `dev-log.md` (S1).
- Increment budget: at the limit. If `RoomView` and `ChoreRow` pass the limit in development, the first cuts are the appliance chips fallback logic, or a short shared child for the loading and error branches that both views repeat (S1); the developer reports it in `dev-log.md` rather than adding files.

## Risks

- Vuetify components are not stubbed in jsdom: tests mount with `createAppVuetify()` as `SettingsView.spec.js` does; `v-card :to` needs the router plugin in the mount options.
- `Intl.NumberFormat` unit style and Romanian locale: Node 22/24 ship full ICU; the test asserts the English text and that Romanian contains the number.
- Date at a day boundary: the household zone is passed to `Intl.DateTimeFormat`; T6 uses a mid-day instant, so the test does not depend on the machine's zone.
- Two requests per room page load (rooms, chores) plus the household: acceptable for tens of chores (D28).

## Changes since the previous version

- C1: `App.spec.js` mocks `@/config.js` (`getHouseholdId: () => null`), so it no longer depends on `web/.env.local`; the Context bullet is corrected (Vite loads `.env.local` in test mode), and row 12, T9 and the Tests paragraph say so. The store and view tests (T3, T5, T6) also mock the config, so no test reads `.env.local`.
- S1: the manual check runs the web tests once with the variable set in `.env.local` and records it in `dev-log.md`. S2: the chore count on a room card shows only when the chores store is `loaded` (Step 5).
- Round 1 (kept): C1 `App.spec.js` Pinia and `ApiError`-keeping mock; C2 `idle` is treated as `loading`, content only when `loaded`; S1–S4 as in v2.
