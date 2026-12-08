---
task: history-infinite-scroll
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: history-infinite-scroll

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Query parser and cursor"

- Commit: `ead169e` feat(history): parse the history query and its cursor
- Changes: `api/src/validation/history.js`: `encodeCursor`, private `decodeCursor`, `isCompletionId`, `checkLimit`; exported `parseHistoryQuery` collects `limit`, `after`, each filter and `filter` errors
- Decisions: filter message "Give a valid ID"; `MAX_CURSOR_LENGTH` 400 kept as a constant (critique suggestion: bounds the decode cheaply); no use of `collect` from `validation/households.js`, because `filter` is a cross-field error and `limit` needs a default
- Tests: none in this commit; T4 (increment 3) covers it through the route
- Review focus: `decodeCursor`: base64url alphabet check, `toISOString` round trip, completion ID shape, canonical re-encoding (padding and stray bits)
- Deviation from the plan: none

## Increment 2: plan step "2. Storage"

- Commit: `78c8bcc` feat(history): list completions by page and read one completion
- Changes: `api/src/db/households.js`: `FieldPath` import, private `FILTER_FIELDS`, `listCompletions` (`doneAt desc`, `__name__ desc`, `startAfter(doneAt, id)`, `limit + 1`), `getCompletion`
- Decisions: none
- Tests: none in this commit; T1, T2, T3, T6 (increment 3)
- Review focus: `startAfter` with a Date and a plain document ID on a collection query (proved on the emulator by T2, whose page edge falls inside five completions with the same `doneAt`)
- Deviation from the plan: none

## Increment 3: plan step "3. Routes"

- Commit: `dcbfed5` feat(history): add GET routes for the completion history and one completion
- Changes: `api/src/routes/households.js`: `GET /:householdId/completions` (400 `Invalid query` with `fields`, then `{ completions, next }`), `GET .../chores/:choreId/completions/:completionId` (404 `Completion not found`); `api/test/history-api.test.js`: new
- Decisions: the test app wraps the real store and counts `listCompletions` calls, so T4 proves no completion read on a 400 without a second app
- Tests: T1 order and ties, only public fields, `next: null`; T2 25 completions in two pages, no repeat or gap, tie across the page edge; T3 `roomId` of a room with no document, two filters → `fields.filter`; T4 table of 9 invalid queries (non-ISO `doneAt`, bad ID, padding, stray bits, `limit` 0/51/abc, `a%2Fb`, repeated `roomId`) → 400 with that field, zero list calls; T5 401/403/404; T6 the POST's `Location` answers the same record, unknown completion 404
- Review focus: 400 before any completion read (SEC-9); `next` is built from the last returned record only when `hasMore`
- Deviation from the plan: none

## Increment 4: plan step "4. Indexes"

- Commit: `a0715d4` feat(history): add the composite indexes for the history filters
- Changes: `firestore.indexes.json`: new, 3 composite indexes; `firebase.json`: `firestore.indexes`; `api/test/history-api.test.js`: T7
- Decisions: none
- Tests: T7 each of `room.id`, `chore.id`, `by.uid` has an index with `doneAt` DESCENDING; `firebase.json` references the file
- Review focus: the indexes are not checked by the emulator; they deploy with `deploy`
- Deviation from the plan: none

## Increment 5: plan step "5. Web store"

- Commit: `91877c8` feat(history): add the history store with page loading and day groups
- Changes: `web/src/stores/history.js`: new (`completions`, `next`, `timezone`, `state`, `errorStatus`, `days`, `load`, `loadMore`); `web/src/stores/__tests__/history.spec.js`: new
- Decisions: a `generation` counter (critique suggestion): `load()` increments it, and a `loadMore` or `load` answer from an older generation is dropped, so leaving and reopening History during a page request cannot append the old page to the new list
- Tests: T8 load sets completions, cursor and zone; `loadMore` sends the URL-encoded cursor (`a/b=` → `a%2Fb%3D`) and appends; a failed `loadMore` rejects with the error and keeps rows and cursor; a failed `load` sets `error` and the status; `days` puts 23:30 UTC on 1 December into 2 December (Bucharest)
- Review focus: the generation check in both actions
- Deviation from the plan: the generation counter (two checks, a few lines), from the critique's suggestion

## Increment 6: plan step "6. Row" (with the step 8 locales)

- Commit: `b96ea0a` feat(history): add the read-only completion row and the history texts
- Changes: `web/src/components/HistoryRow.vue`: new; `web/src/i18n/locales/history/{ro,en}.json`: new (`empty`, `end`, `retry`, `minutes`, `status.*`, `error.{load,more}`)
- Decisions: the details line skips a null room (a completion's `room` copy can be null) and zero minutes; no `history.title` key, the page reuses `pages.history.title` as step 8 says
- Tests: covered by T9 (increment 7)
- Review focus: the time is formatted in the household's zone, not the browser's (D29)
- Deviation from the plan: the history locale files are created here, not in step 8, because the row uses them

## Increment 7: plan step "7. Page"

- Commit: `35101d1` feat(history): add the history page with infinite scroll
- Changes: `web/src/views/HistoryView.vue`: new; `web/src/views/__tests__/HistoryView.spec.js`: new
- Decisions: the TODO marker is a `//` comment in `<script setup>` (critique suggestion), not template text; lists use `style="list-style: none"` as `TodayView` does
- Tests: T9 day headers via `formatDay`, row details with the translated status and 12:00 in Bucharest; reaching the end loads page 2 once, shows the end text, and a second intersect sends nothing; with `next: null` the end text shows with no request. T10 first-page error shows the reason and Retry reloads; later-page error keeps the rows, shows `history.error.more` and the server reason, and the slot's Retry loads the same cursor again; empty state
- Review focus: the error slot's Retry is Vuetify's `props.onClick`, which only loads while the end sentinel is intersecting (critique suggestion: tap it once in the manual test)
- Deviation from the plan: T9 and T10 make the end sentinel (`VInfiniteScrollIntersect`) emit `intersect` instead of emitting `load` with a fake `done`, so Vuetify's own `done` runs and its `empty` and `error` slots really render; same coverage, closer to the browser

## Increment 8: plan step "8. Router, placeholder, locales"

- Commit: `dafaa59` feat(history): route History to its page and remove the placeholder
- Changes: `web/src/router/index.js`: lazy `HistoryView.vue`, `meta: { requiresAuth: true }`, the `placeholder` constant and its comment removed; `web/src/views/PlaceholderView.vue`: deleted; `web/src/i18n/locales/pages/{ro,en}.json`: `comingSoon` removed; `web/src/views/__tests__/TodayView.spec.js`: the `comingSoon` assertion removed (the plan says so: the key no longer exists)
- Decisions: none
- Tests: existing router, i18n key-parity and view tests pass
- Review focus: no other user of `meta.titleKey` or `pages.comingSoon` (searched)
- Deviation from the plan: none in this step. Task size: production code is 393 changed lines (335 without blanks and comments) in 8 code files, plus JSON; no new dependency. That is over the plan's ~300 but inside the critique's estimate (320–340). The plan's fallback cuts (page-1 Retry, row minutes) save about 10 lines and would leave R12 and R8 partly unmet, so the user chose on 2026-12-08 to accept the size as is. Impact: none on scope; a larger diff to review

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 155 passed, 0 failed |
| test: `npm --prefix web run test:unit -- --run` | 222 passed, 0 failed (28 files) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built (the existing chunk size warning only) |

## Notes for testing

- Seed the demo household (`npm --prefix api run seed`), start the API and the web app, sign in and open History.
- Expect day headers, newest first, 20 rows on the first page; scroll to the end: one request with `?after=`, then "Acesta este tot istoricul." and no more requests (DevTools Network).
- Later-page error: block the `?after=` request in DevTools (or stop the API) and scroll down; the rows stay, the error shows; restore and tap "Încearcă din nou" once (critique: Vuetify reloads only while the end is visible).
- Completions for an earlier day have `doneAt` at local noon (D74), so they show 12:00.
- The API filters (`?roomId=`, `?choreId=`, `?uid=`) can be tried with curl; the page has no filter UI yet (TD-history-infinite-scroll-1).
