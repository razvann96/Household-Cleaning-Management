---
task: history-infinite-scroll
artifact: scope
version: 1
status: confirmed
branch: history-infinite-scroll
roadmap_item: history-infinite-scroll
---

# Scope: Completion history with cursor pagination and infinite scroll

## Goal

A member opens History and scrolls through the household's completions, newest first, loaded page by page. The member can narrow the list to one room, one person or one chore. This is the brief's MVP "Istoric per task, cameră și persoană", and it earns the +5 bonus.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `GET /api/households/:householdId/completions` lists completions newest first (`doneAt` desc, then ID desc) | Given 3 completions, the answer is `{ completions, next }` with the 3 in that order, and each record has the shape of the POST answer (no `previous` or `applied`) |
| R2 | Cursor pagination: `limit` (1–50, default 20) and an opaque `after` cursor from the previous answer's `next` | Given 25 completions and `limit=20`, page 1 has 20 and a `next`; page 2 with `after=next` has the other 5, with no repeats or gaps, and `next: null` |
| R3 | One optional filter: `roomId`, `choreId` or `uid` (the completion's `by.uid`) | `?roomId=kitchen` returns only that room's completions, also for a deleted room or chore (D61); two filters at once answer 400 with `fields` |
| R4 | Invalid query parameters answer 400 with `fields` before any read (SEC-9) | A malformed or tampered `after`, `limit=0`, `limit=51` or an ID failing `ID_PATTERN` gets 400 |
| R5 | Auth as on every household route | Without a token the answer is 401; a non-member gets 403 and an unknown household 404 |
| R6 | `GET .../completions/:completionId` returns one completion (closes TD-completions-api-F1) | The POST's `Location` answers 200 with the same record; an unknown ID answers 404 |
| R7 | `firestore.indexes.json` holds the composite indexes for the three filters with `doneAt` desc, and `firebase.json` references it | The file lists `room.id`, `chore.id` and `by.uid`, each with `doneAt` desc (deployed later by `deploy`) |
| R8 | The History page (replaces the placeholder, TD-web-layout-shell-1) shows read-only rows: chore title, room, who, translated status, minutes, and the time in the household's zone, under day headers | With seeded data, History shows the newest completions under a header for each day |
| R9 | Infinite scroll with Vuetify `VInfiniteScroll` loads the next page near the end and stops at `next: null` | Scrolling down loads page 2 once; at the end an "all loaded" text shows and no further request is sent |
| R10 | Room and person selects on the page filter the list, one at a time, stored in the URL query (`roomId`, `uid`, `choreId`) | Picking a room reloads from page 1 with `?roomId=`; picking a person clears the room; a reload keeps the filter |
| R11 | A "History" item in the chore row's ⋮ menu opens `/history?choreId=<id>`, where a clearable chip shows the chore filter | From a chore row, History lists only that chore's completions, and clearing the chip shows the whole feed |
| R12 | Loading, empty, and error states, including a failed later page, with the `apiErrors` reason and Retry | When the first or a later page fails, the reason shows; Retry loads that page again, and the rows already shown stay |

## Out of scope

- Undo or other actions from History (read-only rows).
- Combined filters, date ranges, search and statistics (v2: time per person, freshness score).
- Real-time updates; a new completion shows after the page is reopened or the filter changes.
- Deploying the indexes (`deploy`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Firestore query cursors (`orderBy` + `startAfter` + `limit`), cursor = encoded `doneAt` + ID | Stable under inserts and deletes; no extra read; ties broken by ID | The cursor must be validated (SEC-9) | chosen |
| Cursor = last completion ID, server reads its snapshot | Simple token | One extra read; breaks if that completion was undone meanwhile | rejected |
| Offset pagination (`offset()`) | Simplest | Firestore bills the skipped documents; rows shift when completions are added | rejected |
| Vuetify 4 `VInfiniteScroll` (installed, 4.3.6) | No dependency (D31); `load({ done })` with `ok`, `empty` and `error` states | Tied to Vuetify | chosen |
| VueUse `useInfiniteScroll` or `vue-infinite-loading` | Framework-independent | A new runtime dependency | rejected |
| Combinable filters | More flexible | More composite indexes and validation | rejected (one filter at a time) |

Sources:

- https://firebase.google.com/docs/firestore/query-data/query-cursors
- https://docs.cloud.google.com/firestore/docs/samples/firestore-query-cursor-pagination
- https://vuetifyjs.com/en/components/infinite-scroller/
- https://vueuse.org/core/useInfiniteScroll

## Constraints and assumptions

- The emulator does not enforce composite indexes; production needs them (R7).
- Completions keep their `room`, `chore` and `by` copies (D61), so history survives renames and deletes.
- The person choices come from the household's `members`; the room choices come from the rooms store (deleted rooms are reachable only through a chore link).

## Impact

- Code areas touched: `api/src/routes/households.js`, `api/src/db/households.js`, a new `api/src/validation/history.js`, `firestore.indexes.json`, `firebase.json`; `web/src/views/HistoryView.vue`, a new `web/src/stores/history.js`, a row component, `ChoreRow.vue` (menu item), `router/index.js`, locales.
- Blast radius: low. The API changes are read-only additions; the web change replaces a placeholder page.
- Increment budget: about 300 lines, close to the limit. If planning finds it over, R11 (the chore-menu link and chip) becomes the follow-up `history-chore-link`.

## Split and placeholders

None planned (see Impact).

## Follow-ups

- Roadmap order: move `deploy` 10 positions later, after `e2e-smoke` (the user's choice on 2026-12-08). task-doc-updates renumbers `docs/ROADMAP.md`.

## Open questions

- None
