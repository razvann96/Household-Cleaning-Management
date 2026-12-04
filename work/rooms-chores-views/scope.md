---
task: rooms-chores-views
artifact: scope
version: 1
status: confirmed
branch: rooms-chores-views
roadmap_item: rooms-chores-views
---

# Scope: Rooms page and Room page

## Goal

From the Rooms page the user sees the rooms of a household and opens one to read its appliances and chores, each with a due badge, effort, recurrence and last-done date; loading, empty, error and not-found states are handled. Read-only: Pinia stores for rooms and chores feed both pages, and the Today page will reuse them.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The API adds `due` (`overdue`, `today`, `upcoming` or `null`) to every chore of `GET /api/households/:householdId/chores`, computed with the existing `dueState` in the household time zone (D29) | Given chores due yesterday, today, tomorrow and never, when listed, then each carries the matching `due` and the never-due one `null` |
| R2 | One module gives the household ID: `VITE_DEMO_HOUSEHOLD_ID` from `web/.env.local`, documented in a new `web/.env.example`; marked `TODO(TD-rooms-chores-views-1)` | Given the variable is set, when the module is read, then it returns the value; given it is missing or blank, then it returns `null` |
| R3 | A rooms store loads the rooms through `api/http.js` and exposes `rooms`, a state (`loading`, `loaded`, `error`) and the error status | Given a fake API answering two rooms, when `load` runs, then `rooms` has both and the state is `loaded`; given an `ApiError`, then the state is `error` with its status |
| R4 | A chores store loads the household's chores once and returns the chores of a room, in the API's due order | Given a fake API with chores in two rooms, when `load` runs, then the chores of room a are returned and none of room b |
| R5 | `/rooms` shows a card per room (name, translated type, appliance count, chore count) linking to `/rooms/:roomId`, replacing the placeholder | Given two rooms, when the page renders, then two cards show their names and counts, each linking to its room |
| R6 | `/rooms/:roomId` shows the room's name, its translated appliances and its chores, each with title, minutes, effort, recurrence text, last-done date and a translated due badge | Given a room with one overdue chore, when the page renders, then the chore row shows its title, minutes, effort, "every N days", the last-done date and an "Overdue" badge |
| R7 | Both pages show loading, empty and error states (`BaseState`); an unknown room shows a translated not-found state with a link back to Rooms; the page never shows an API message (VUE-5) | Given a pending request, an empty list, a 500 and a 404 room, when rendered, then each shows its own translated state, and the 500 case does not show `error.message` |
| R8 | All new texts exist in Romanian and English under a new `rooms` locale feature with the same keys; a chore without `lastDoneAt` shows "never done" and one without a due date has no badge | Given both languages, when the locale test runs, then the keys match; given `lastDoneAt: null` and `due: null`, then "never done" shows and no badge |

## Out of scope

- Writing: creating, editing, deleting or checking off rooms and chores (`rooms-crud-ui`, `chores-crud-ui`, `today-ui`).
- Colored freshness tiles, overdue counts on room cards, pause (v2).
- Authentication and the real household choice (`auth-web-google`, `onboarding-ui`); seed data (`seed-data`: until then the demo household is entered by hand in the emulator).
- Fixed and one-off recurrence text: only `elastic` exists in the data today; other types show no recurrence text.
- Today page and History page (still placeholders).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Household ID from `VITE_DEMO_HOUSEHOLD_ID` | no fake ID in code; removed with auth | needs a `.env.local` entry | chosen |
| Hard-coded household ID | no setup | fake ID in committed code | rejected |
| API route listing households | no setup | open list leaks data; thrown away at `auth-api` | rejected |
| `due` computed by the API on each chore | one request; no time-zone code in the browser (D29) | small change in `api/` | chosen |
| Web calls `?due=` filters and marks by ID | no API change | three requests per page | rejected |
| Web computes the badge from `nextDueAt` | no API change | duplicates the logic; against D29 | rejected |
| Load all chores once, filter by room in the store | one request; Today reuses the store | a household has tens of chores | chosen |
| `GET /chores?roomId=` per room page | smaller answers | one request per room, store reloads | rejected |

Sources (standard references consulted, not re-fetched in this session):

- https://pinia.vuejs.org/core-concepts/ (setup stores)
- https://vuetifyjs.com/en/components/cards/ and https://vuetifyjs.com/en/components/chips/ (cards and chips)
- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat

## Constraints and assumptions

- Vue 3, Pinia 4 setup stores (VUE-2), Vuetify 4, vue-i18n; no new dependency.
- Stores call the API only through `api/http.js` (VUE-3); pages are lazy routes (VUE-4); touch targets at least 44 px (VUE-6).
- Chore fields as stored: `title`, `room: { id, name }`, `appliance`, `recurrence: { type: "elastic", everyDays }`, `minutes`, `effort` (1–3), `importance`, `lastDoneAt`, `nextDueAt`. Titles are shown as stored; catalog keys (room type, appliance type) are translated through the `catalog` locale files (D26).
- Last-done dates are formatted with `Intl.DateTimeFormat` in the household's `timezone`.
- The read routes stay open until `auth-api` (TD-read-api-1); the web app shows whatever household the variable names.

## Impact

- Code areas touched: `api/src/routes/households.js`; `web/src/` (new `config`, `stores/rooms`, `stores/chores`, `views/RoomsView`, `views/RoomView`, a chore row component, router, `i18n/locales/rooms`, `PlaceholderView` no longer serves Rooms); `web/.env.example`.
- Blast radius: low. The API change adds one field to a read route; the web change replaces one placeholder route.
- Increment budget: fits, near the limit (about 8 to 10 production files, about 300 lines); the plan keeps the chore row and the badge in one component and stays within the budget or splits.

## Split and placeholders

None beyond `TODO(TD-rooms-chores-views-1)` (the household ID from the environment). `TD-web-layout-shell-1` keeps only Today and History.

## Follow-ups

- `seed-data`: fills the demo household so the pages show data without manual entry.
- `rooms-crud-ui` and `chores-crud-ui`: forms and the chore recurrence types shown here only for `elastic`.

## Open questions

- None
