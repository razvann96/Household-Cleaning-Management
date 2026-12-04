---
task: rooms-chores-views
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested
---

# Plan critique: rooms-chores-views, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 each map to a step and a test (T1–T8). The not-found case comes from the rooms list instead of a 404, which meets R7. |
| One logical increment; existing behavior keeps working | fail | The API change is additive (existing API tests use `deepEqual` on chores nowhere, only on ids and single fields). But `App.spec.js` would break: it mounts the app with no Pinia (see C1). |
| Within the increment budget (files, lines, dependencies) | pass | My estimate: about 285 production lines (route 12, config 8, stores 70, `ChoreRow` 50, `RoomsView` 55, `RoomView` 80, router 8); 8 code files, plus 2 locale files and `.env.example` (11 if those count). No new dependency. At the limit, see suggestion S1. |
| Testable: essential tests mapped to requirements, commands given | fail | T9 says the existing `App.spec.js` passes unchanged; it does not (C1). Otherwise T1–T8 are essential and mapped; commands given. |
| Concise: under about 200 lines, snippets only for critical parts | pass | About 150 lines; two snippets, both critical. |
| Follows `docs/standards/` (rule IDs) | pass | VUE-2, 3, 4, 5, 6 and TEST-4, 7 are applied. Pages never show `error.message`. No `v-html`. |
| Consistent with `docs/ARCHITECTURE.md` | pass | D26 (catalog keys translated in the web), D28 (chores read whole), D29 (`due` computed on the server). The plan adds `due` to the architecture doc through `task-doc-updates`. |
| No over-engineering | pass | The appliance "string or `{ type, name }`" fallback is a small cost for an unfixed shape and is named as the first cut. |
| Placeholders recorded, with what removes them | pass | `TD-rooms-chores-views-1` in code and in the table; the two others are recorded without a code ID. |
| Snippets correct and secure | fail | The Step 1 snippet is correct: `timezone` is already in scope, `nextDueAt` is an ISO string or `null`, and the `?due=` filter and its 400 are unchanged. The view states have a gap (C2). |
| Risks identified | pass | Vuetify mount, Intl in Romanian, day boundary, request count. |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Context (`App.spec.js` bullet), Tests T9 | The plan says the existing `web/src/__tests__/App.spec.js` keeps passing unchanged. It mounts the app with `[createAppI18n, createAppVuetify, router]` only, with no Pinia (`App.spec.js:20-27`). Once `/rooms` renders `RoomsView`, `useRoomsStore()` throws "getActivePinia() was called but there was no active Pinia" in four tests that visit `/rooms`. The same file mocks `@/api/http.js` as `{ get: vi.fn() }`, so `ApiError` is missing from the mock; any store code that reads `ApiError` in a catch (with a household ID set) throws too. | State in the plan that `App.spec.js` changes, as TEST-7 asks: add `createPinia()` to `mountApp`, and make the mock keep `ApiError` (`importOriginal` spread, or export it from the factory). Add `App.spec.js` to the Files table (row 12) and change T9 from "existing" to "existing, adjusted: Pinia plugin and a mock that keeps `ApiError`". The new view and store tests (T3, T5, T6) use the same partial mock; say so in the Tests paragraph. |
| C2 | Step 5 (`RoomsView`, `RoomView`) | The stores start in state `"idle"`, but the views list only `loading`, `error`, empty and loaded. The first render happens before `onMounted` runs `load()`. In `RoomView`, `idle` falls into "otherwise": `roomById(...)` is `undefined`, so the title and the appliance section read `room.name` of `undefined` and the render throws. In `RoomsView`, `idle` with an empty `rooms` list flashes the "empty" state before loading starts. | Say that `idle` is shown as `loading` in both views (for example `loading = state === 'idle' \|\| state === 'loading'`), and that the not-found and content branches run only when the rooms store is `loaded` and the chores store is `loaded`. Add the first-render case to T5 or T6 (pending request: loading shown, no error thrown). |

## Suggestions

- S1. The plan sits at the budget (11 files if the locale files and `.env.example` count). Ask the developer to report the real file and line counts in `dev-log.md`. `RoomsView` and `RoomView` repeat the same loading and error branches; if that repetition costs more than the appliance fallback, a short shared child component is a better cut than the one named in "Size".
- S2. Step 6 edits `PlaceholderView.vue` (its `TODO` comment names Rooms). List that file in the Files table as a one-line modify.
- S3. The scoped `.nav-link[aria-current="page"]` rule in `AppNavigation.vue` bolds only an exact match, so on `/rooms/:roomId` the Rooms item may not be bold. The plan's manual check covers the highlight; also look at the bold, and record it in `dev-log.md` if it is missing.
- S4. R4 says the chores store loads "once"; the plan reloads on every `RoomView` mount. That is fine (fresh data), but say so in one sentence so the developer does not add caching.

## Decision

changes-requested: run task-planning again (C1, C2).
