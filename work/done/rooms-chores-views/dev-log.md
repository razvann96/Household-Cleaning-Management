---
task: rooms-chores-views
artifact: dev-log
plan_version: 3
round: 1
status: done
---

# Development log: rooms-chores-views

One entry per increment, in commit order.

## Increment 1: plan step "1. API: `due` on each chore"

- Commit: `7c0b73f` feat(api): add due state to every listed chore
- Changes: `api/src/routes/households.js`: the list route maps every chore to `{ ...chore, due }` (`null` when `nextDueAt` is `null`, else `dueState`), then filters by `roomId` and by `due` on the field; `api/test/households.test.js`: T1.
- Decisions: `today = now()` is read once per request, before the map. The `?due=` 400 check still runs first.
- Tests: T1 lists the four seeded chores and checks `overdue`, `today`, `upcoming`, `null` in order.
- Review focus: the `nextDueAt === null` guard (`new Date(null)` is the epoch); the `due` filter now compares the field, same result as before (existing filter test passes).
- Deviation from the plan: none.

## Increment 2: plan step "2. Config module"

- Commit: `cbbe89c` feat(web): read the demo household ID from the environment
- Changes: `web/src/config.js`: `getHouseholdId(env)` with `TODO(TD-rooms-chores-views-1)`; `web/.env.example`: the variable and a comment; `web/src/__tests__/config.spec.js`: T2.
- Decisions: a non-string value (for example a number) also gives `null`.
- Tests: T2 checks the trimmed value, and `null` for missing, blank and non-string.
- Review focus: none in particular.
- Deviation from the plan: none.

## Increment 3: plan step "3. Rooms store"

- Commit: `ff05cb2` feat(web): add the rooms store
- Changes: `web/src/stores/rooms.js`: setup store with `rooms`, `state` (`idle` first), `errorStatus`, `load`, `roomById`; `web/src/stores/__tests__/rooms.spec.js`: T3.
- Decisions: a successful load resets `errorStatus` to `null`; a failed reload keeps the previous `rooms`.
- Tests: T3 checks `loading` then `loaded` with `roomById`, `error` with status 500, and `error` without an API call when there is no household ID.
- Review focus: `fail()` use for the no-ID case (state `error`, status `null`).
- Deviation from the plan: none.

## Increment 4: plan step "4. Chores store"

- Commit: `e29b20d` feat(web): add the chores store
- Changes: `web/src/stores/chores.js`: `chores`, `timezone`, `state`, `errorStatus`, `load` (chores and household in `Promise.all`), `byRoom`; `web/src/stores/__tests__/chores.spec.js`: T4.
- Decisions: none beyond the plan.
- Tests: T4 checks `byRoom` keeps only that room's chores in the API's order and stores the time zone; a failing household request gives `error`.
- Review focus: the whole load fails if the household request fails (the dates need the zone).
- Deviation from the plan: none.

## Increment 5: plan step "6. Router and texts" (texts)

- Commit: `a35c57f` feat(web): add the rooms texts in Romanian and English
- Changes: `web/src/i18n/locales/rooms/{ro,en}.json`: the keys of the plan.
- Decisions: `card.appliances` and `card.chores` have three forms (none, one, many) so "0" reads "no appliances" / "niciun aparat" (S2 of the critique). Romanian "20 aparate" lacks "de"; accepted for tens of items.
- Tests: T8 (existing locale test) covers the new files.
- Review focus: Romanian wording.
- Deviation from the plan: committed before the components that use it, so every commit passes the tests.

## Increment 6: plan step "5. Components" (chore row)

- Commit: `defbb79` feat(web): add the chore row with its due badge
- Changes: `web/src/components/ChoreRow.vue`: title, due chip (`data-testid="due-badge"`), minutes, effort, elastic recurrence, last-done date or "never done"; `web/src/components/__tests__/ChoreRow.spec.js`: T7.
- Decisions: the details line is one text line joined by "·" in the template; the recurrence shows only for `elastic` and uses `Intl.NumberFormat` unit style.
- Tests: T7 checks "never done" and no badge, no recurrence text for another type, and the Romanian recurrence text contains the number.
- Review focus: `timezone` null falls back to the browser zone (`timeZone: undefined`), only before the household loads, which the views never render.
- Deviation from the plan: none.

## Increment 7: plan steps "5. Components" (views) and "6. Router"

- Commit: `0185e0b` feat(web): add the rooms page and the room page
- Changes: `web/src/views/RoomsView.vue` and `RoomView.vue`: states as in the plan (`idle` counts as loading, not-found only when both stores are loaded, heading never shows the not-found title early, S1 of the critique); `web/src/router/index.js`: `/rooms` and `/rooms/:roomId` (`room`), lazy; `web/src/views/PlaceholderView.vue`: the comment loses Rooms; `web/src/__tests__/App.spec.js`: Pinia plugin, `http.js` mock keeping `ApiError`, `config.js` mock returning `null`; `web/src/views/__tests__/RoomsView.spec.js` and `RoomView.spec.js`: T5, T6.
- Decisions: appliance label is `name` if present, else the catalog translation of the string or `type`, else the raw value. Both views call `load()` on mount for both stores.
- Tests: T5 (cards with name, type, counts, `href`; loading on first render and pending; empty; 500 without the API message), T6 (overdue row with all details and badge; loading without the not-found heading; not-found with a link to `/rooms`), T9 (App.spec adjusted; all earlier tests pass).
- Review focus: the loading/error/not-found order in `RoomView`; the card counts shown only when the chores store is `loaded`.
- Deviation from the plan: none.

## Size

| Item | Real |
| --- | --- |
| Production code files | 9: `households.js`, `config.js`, two stores, `ChoreRow.vue`, two views, `router/index.js` (plus the one-line `PlaceholderView.vue` change) |
| Changed production lines | about 310 added, 8 removed (`ChoreRow` 62, `RoomView` 82, `RoomsView` 54, chores store 44, rooms store 37, `households.js` +12/-7, `config.js` 9, router +6/-2) |
| New runtime dependencies | none |

At the limit, as the plan expected; no cut was needed.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 32 passed, 0 failed |
| test: `npm --prefix web run test:unit -- --run` | 46 passed, 0 failed (12 files) |
| test: web again with `VITE_DEMO_HOUSEHOLD_ID=some-household` in `web/.env.local` (S1) | 46 passed, 0 failed; the file was removed afterwards |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built |

## Known issues

- The Rooms navigation item is not highlighted on `/rooms/:roomId`: in the dev server, with the Rooms link at `/rooms/x`, no link had `aria-current` (it is `page` and bold on `/rooms`). `AppNavigation` was left unchanged, as the plan says (S3). `task-doc-updates` can record it in `docs/KNOWN_ISSUES.md`.

## Notes for testing

- The browser check with data was not done in development (it needs the emulators, both dev servers and a household entered by hand); only `/rooms` and `/rooms/x` were opened with no household ID, which showed the translated error and the page heading, and the navigation check above. The tester should do the full manual check of the plan: start `npm --prefix api run emulators`, enter a household (`timezone`, two rooms, a few chores with `recurrence: { type: "elastic", everyDays }`, `due` comes from the API) in the emulator UI on `:4000`, put its ID in `web/.env.local` as `VITE_DEMO_HOUSEHOLD_ID`, run both dev servers, open `/rooms` and a room in both languages, `/rooms/x`, and with the API stopped.
- The seed data of `api/test` uses another recurrence shape (`{ every, unit }`): the row then shows no recurrence text, by design.
