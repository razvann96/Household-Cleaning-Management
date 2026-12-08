---
task: history-infinite-scroll
artifact: pr
branch: history-infinite-scroll
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/34
---

# feat(history): completion history with cursor pagination and infinite scroll

## Summary

A member opens History and scrolls through the household's completions, newest first, under a header for each day, loaded page by page with Vuetify `VInfiniteScroll`. The API lists completions with an opaque cursor and one optional filter (`roomId`, `choreId` or `uid`), and returns one completion at the POST's `Location`. This is the brief's MVP "Istoric per task, cameră și persoană" (+5 bonus). The filter selects and the chore-menu link (R10, R11) move to the follow-up `history-filters-ui`, by the user's choice.

## Changes

- `api/src/validation/history.js` (new): `parseHistoryQuery` checks `limit` (1–50, default 20), `after` and the filters, collecting every error into `fields`; `encodeCursor` and a strict `decodeCursor` (base64url of `doneAt|id`, ISO round trip, completion ID shape, canonical re-encoding), so a tampered cursor answers 400 before any read (SEC-9).
- `api/src/db/households.js`: `listCompletions` orders by `doneAt` desc then document ID desc, `startAfter(doneAt, id)`, reads `limit + 1` to know whether there is a next page; `getCompletion`.
- `api/src/routes/households.js`: `GET /api/households/:householdId/completions` → `{ completions, next }`, 400 `Invalid query` with `fields`; `GET .../chores/:choreId/completions/:completionId` → the record or 404 (closes TD-completions-api-F1).
- `firestore.indexes.json` (new) and `firebase.json`: composite indexes for `room.id`, `chore.id` and `by.uid` with `doneAt` desc (deployed later by `deploy`).
- `web/src/stores/history.js` (new): `load`, `loadMore` (a failed page keeps the rows), `days` grouped in the household's zone, and a generation counter so a stale page is never appended after History is reopened.
- `web/src/components/HistoryRow.vue` and `web/src/views/HistoryView.vue` (new): read-only rows (chore, room, who, translated status, minutes, time in the household's zone), loading, empty, error and end states, Retry for the first and for a later page; locales `history/{ro,en}.json`.
- `web/src/router/index.js`: `/history` routes to the new page; `PlaceholderView.vue` and `pages.comingSoon` removed (closes TD-web-layout-shell-1).
- No new dependency, no data model change. Production code: 8 code files, 393 changed lines (over the ~300 budget; accepted by the user on 2026-12-08), plus JSON.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (`test-report.md`, E1–E15): with the emulators seeded (`seed:catalog`, `seed`), the API and the web app running, open History: day headers, 20 rows, newest first, times in Europe/Bucharest. Scroll to the end: one `?after=` request per page, then "Acesta este tot istoricul." and no further request. Block a `?after=` request: the rows stay, the error shows with its reason, and "Încearcă din nou" loads that page once. Through the API: `?roomId=`, `?uid=` and `?choreId=` filter (also for a deleted chore), two filters or a tampered `after` answer 400, and the POST's `Location` answers 200 with the same record.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (API 155, web 222; 15 exploratory checks) |

## Tech debt

- TD-history-infinite-scroll-1: no room or person filter on the page and no chore link or chip (R10, R11); the API already filters. Removed by `history-filters-ui`.
- Resolved: TD-web-layout-shell-1 (History placeholder), TD-completions-api-F1 (GET for the POST's `Location`).
- Known issue: `api/test/seed-demo.test.js` hung once under heavy machine load and passed on rerun; not caused by this task (low).

## Follow-ups

- history-filters-ui: room and person selects in the URL query, a History item in the chore menu and a clearable chore chip (R10, R11).
- Roadmap: move `deploy` 10 positions later, after `e2e-smoke` (the user's choice on 2026-12-08).
