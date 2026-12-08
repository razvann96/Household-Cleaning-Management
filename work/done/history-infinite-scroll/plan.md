---
task: history-infinite-scroll
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Completion history with cursor pagination and infinite scroll

## Summary

The API gets `GET .../completions`, a cursor-paginated list of completions, newest first, with one optional filter (`roomId`, `choreId` or `uid`), and `GET .../chores/:choreId/completions/:completionId`, one completion. `firestore.indexes.json` holds the composite indexes for the filters. The web History page replaces the placeholder: completions under day headers, loaded page by page with Vuetify `VInfiniteScroll`.

**Split (user's choice, 2026-12-08):** the estimate was about 375 lines, so R10 (room and person selects, URL query) and R11 (the chore-menu link and chip) move to the follow-up `history-filters-ui` (web only; the API filters are already in this task). This task covers R1–R9 and R12.

## Context

- `api/src/routes/households.js`: `requireMember` (404/403, SEC-5) and the `choreId` and `completionId` param handlers (404 before any read) already serve the new single GET; the POST's `Location` is `/api/households/:h/chores/:c/completions/:id` (TD-completions-api-F1).
- `api/src/db/households.js`: the private `toCompletionRecord` picks the public fields (API-9); `listCompletionsBetween` is the existing completions query.
- `api/src/validation/chores.js`: `isDay`; `api/src/db/firestore.js`: `ID_PATTERN` (SEC-9).
- `web/src/stores/chores.js`: the store pattern (state, `errorStatus`, household loaded together for its `timezone`, D29).
- `web/src/apiErrors.js`: `failureMessage(key, failure)` and the reasons (D113); `BaseState` takes `message` and `reason`.
- `web/src/days.js` `todayIn(zone, instant)`: the day key; `web/src/planActions.js` `formatDay(day, locale)`: the day header text.
- Vuetify 4.3.6 `VInfiniteScroll` (checked in `node_modules`): emits `load({ side, done })`, `done("ok" | "empty" | "error")`; slots `empty`, `error({ props })` (`props.onClick` loads again) and `loading`; no request is made while the status is `empty`. Without a `height` its observer root is the viewport, so the page scrolls normally.
- `web/src/views/PlaceholderView.vue`: only History uses it (TD-web-layout-shell-1).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/history.js` | create | `encodeCursor`, `parseHistoryQuery(query)` → `{ value }` or `{ fields }` |
| 2 | `api/src/db/households.js` | modify | `listCompletions(householdId, { limit, after, filter })`, `getCompletion(householdId, completionId)` |
| 3 | `api/src/routes/households.js` | modify | `GET /:householdId/completions` and `GET .../chores/:choreId/completions/:completionId` |
| 4 | `firestore.indexes.json` | create | three composite indexes (R7) |
| 5 | `firebase.json` | modify | `"firestore": { "rules": …, "indexes": "firestore.indexes.json" }` |
| 6 | `web/src/stores/history.js` | create | `useHistoryStore`: `completions`, `next`, `timezone`, `state`, `errorStatus`, `days`; `load()`, `loadMore()` |
| 7 | `web/src/components/HistoryRow.vue` | create | one read-only completion row |
| 8 | `web/src/views/HistoryView.vue` | create | the page: states, day groups, `VInfiniteScroll` |
| 9 | `web/src/router/index.js` | modify | `history` → lazy `HistoryView.vue`; the `placeholder` constant, its comment and `meta.titleKey` go |
| 10 | `web/src/views/PlaceholderView.vue` | delete | no route uses it (closes TD-web-layout-shell-1) |
| 11 | `web/src/i18n/locales/history/{ro,en}.json` | create | top key `history` (VUE-5) |
| 12 | `web/src/i18n/locales/pages/{ro,en}.json` | modify | drop `pages.comingSoon` (unused) |
| 13 | tests | create / modify | see Tests |

## Steps

### Step 1. Query parser and cursor (`api/src/validation/history.js`)

- `HISTORY_FILTERS = ["roomId", "choreId", "uid"]`, `DEFAULT_LIMIT = 20`, `MAX_LIMIT = 50`.
- `encodeCursor({ doneAt, id })` → `Buffer.from(`${doneAt}|${id}`).toString("base64url")` (`doneAt` is the record's ISO string).
- `parseHistoryQuery(query)` collects every error into `fields` (API-5), then returns `{ value: { limit, after, filter } }`:
  - `limit`: absent → 20; otherwise a string matching `/^\d{1,2}$/` and 1–50, else `fields.limit`. A repeated parameter arrives as an array and fails the `typeof` check.
  - `after`: absent → `null`; otherwise `decodeCursor`, else `fields.after: "Invalid cursor"`.
  - filters: each given one must be a string passing `ID_PATTERN`, else `fields.<name>`; more than one given → `fields.filter: "Give at most one of roomId, choreId, uid"`. `filter` = `{ name, value }` or `null`.
  - Unknown parameters are ignored, as on `GET .../chores`.

```js
// The cursor is opaque but untrusted: only a canonical encoding of a real instant and a well-formed
// completion ID passes, so a tampered value answers 400 before any read (SEC-9).
function decodeCursor(text) {
  if (typeof text !== "string" || text.length > 400 || !/^[\w-]+$/.test(text)) {
    return null;
  }
  const decoded = Buffer.from(text, "base64url").toString("utf8");
  const [doneAt, id, extra] = decoded.split("|");
  const instant = new Date(doneAt);
  const valid =
    extra === undefined &&
    !Number.isNaN(instant.getTime()) &&
    instant.toISOString() === doneAt &&
    isCompletionId(id) &&
    encodeCursor({ doneAt, id }) === text; // canonical: no padding or stray bits
  return valid ? { doneAt: instant, id } : null;
}
// `<choreId>--<YYYY-MM-DD>` (D73).
const isCompletionId = (id) =>
  typeof id === "string" &&
  id.slice(-12, -10) === "--" &&
  isDay(id.slice(-10)) &&
  ID_PATTERN.test(id.slice(0, -12));
```

### Step 2. Storage (`api/src/db/households.js`, DATA-1, DATA-2)

- Import `FieldPath` with `FieldValue`. A private map `FILTER_FIELDS = { roomId: "room.id", choreId: "chore.id", uid: "by.uid" }`: only the store knows the document layout.
- `listCompletions` reads `limit + 1` documents, so `hasMore` needs no extra request and the last page has `next: null` (R2). It returns `{ completions, hasMore }`.

```js
// Newest first, ties by document ID, so equal doneAt values never repeat or skip across pages (R1, R2).
// A filter on a copy needs a composite index with doneAt (firestore.indexes.json, R7); the emulator
// does not enforce it.
async listCompletions(householdId, { limit, after, filter }) {
  let query = household(householdId).collection("completions");
  if (filter) {
    query = query.where(FILTER_FIELDS[filter.name], "==", filter.value);
  }
  query = query.orderBy("doneAt", "desc").orderBy(FieldPath.documentId(), "desc");
  if (after) {
    query = query.startAfter(after.doneAt, after.id);
  }
  const { docs } = await query.limit(limit + 1).get();
  return {
    completions: docs.slice(0, limit).map((doc) => toCompletionRecord(doc.id, doc.data())),
    hasMore: docs.length > limit,
  };
},
```

- `getCompletion(householdId, completionId)`: one `get` of the document; `null` when missing, else `toCompletionRecord`.

### Step 3. Routes (`api/src/routes/households.js`)

- `GET /:householdId/completions`: `parseHistoryQuery(req.query)`; on `fields`, 400 `{ error: "Invalid query", fields }` (before any read: `requireMember` has read only the household). Then `listCompletions`, and answer `{ completions, next: hasMore ? encodeCursor(completions.at(-1)) : null }`.
- `GET /:householdId/chores/:choreId/completions/:completionId`: the existing param handlers answer 404 for malformed IDs; `getCompletion`, 404 `Completion not found` when `null`, else 200 with the record. Remove the TD-completions-api-F1 note if the code has one (none found).

### Step 4. Indexes (`firestore.indexes.json`, `firebase.json`)

Three entries, `collectionGroup: "completions"`, `queryScope: "COLLECTION"`, fields `[{ <copy field>, ASCENDING }, { doneAt, DESCENDING }]` for `room.id`, `chore.id` and `by.uid`; `fieldOverrides: []`. `__name__` follows the last field's direction implicitly, so `__name__ desc` needs no extra field. The unfiltered query is served by the automatic single-field index.

### Step 5. Web store (`web/src/stores/history.js`, VUE-2, VUE-3)

- State: `completions` `[]`, `next` `null`, `timezone` `null`, `state` `idle`/`loading`/`loaded`/`error`, `errorStatus`.
- `load()`: no current household → `error` without a request (as `chores.js`). Otherwise `loading`, then `Promise.all` of `get(`${base}/completions`)` and `get(base)` (household, for its `timezone`, D29); set `completions`, `next` and `timezone`, then `loaded`; on failure `error` with the `ApiError` status.
- `loadMore()`: `get(`${base}/completions?after=${encodeURIComponent(next)}`)`, appends the completions and replaces `next`; on failure rejects with the error and changes nothing (R12: the rows already shown stay).
- `days` (computed): consecutive groups `{ day, completions }`, `day` = `todayIn(timezone, new Date(doneAt))`. The API order is kept, so one pass that starts a new group when the key changes is enough.

### Step 6. Row (`web/src/components/HistoryRow.vue`)

Props `completion` and `timezone`. A `<li>`: the chore title (`text-body-1`), then one line `text-body-2 text-medium-emphasis`: room name · `by.name` · `t("history.status.<status>")` · `t("history.minutes", { n })` (only when minutes > 0) · the time (`Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone })`).

### Step 7. Page (`web/src/views/HistoryView.vue`)

- On mount: `history.load()`. `idle` and `loading` → `BaseState loading`; `error` → `BaseState error` with `:message="t('history.error.load')"` and `:reason="reasonOfStatus(history.errorStatus)"` (as `TodayView`) and a Retry button calling `load()`; loaded without completions → `BaseState empty` (`history.empty`).
- Loaded with completions: `<v-infinite-scroll @load="onLoad">` around, for each of `days`, an `<h2 class="text-subtitle-1">` (`formatDay(day, locale)`) and a `<ul class="list-none">` of `HistoryRow`. Slot `empty`: `history.end` ("That is the whole history."). Slot `error="{ props }"`: `BaseState error` (`history.error.more`, `:reason="reasonOf(moreFailure)"`) and a `v-btn` "Try again" with `v-bind="props"` (Vuetify loads the same page again).
- Add `// TODO(TD-history-infinite-scroll-1): the room and person filters and the chore link come in history-filters-ui.` above the template's list.

```js
// VInfiniteScroll asks for more near the end; `empty` stops further requests (R9), and `error` keeps the
// rows and shows the error slot with Retry (R12).
async function onLoad({ done }) {
  if (history.next === null) {
    return done("empty");
  }
  try {
    await history.loadMore();
    moreFailure.value = null;
    done(history.next === null ? "empty" : "ok");
  } catch (failure) {
    moreFailure.value = failure;
    done("error");
  }
}
```

### Step 8. Router, placeholder, locales

Router: `component: () => import("../views/HistoryView.vue")`, `meta: { requiresAuth: true }` (the view sets its own title, as the other pages). Delete `PlaceholderView.vue` and `pages.comingSoon` in both files; in `TodayView.spec.js` drop the assertion that uses `comingSoon` (the placeholder no longer exists). Locale keys under `history`: `title`, `empty`, `end`, `retry`, `minutes`, `status.{done,partial,skipped,postponed}`, `error.{load,more}`. Reuse `pages.history.title` for the title instead of a new key.

## Interfaces and data

| Method | Path | Request | Responses |
| --- | --- | --- | --- |
| GET | `/api/households/:householdId/completions` | query `limit` (1–50, default 20), `after` (the previous `next`), at most one of `roomId`, `choreId`, `uid` | 200 `{ completions: [{ id, chore, room, by, status, doneAt, minutes }], next: string \| null }`; 400 `{ error, fields }`; 401; 403; 404 |
| GET | `/api/households/:householdId/chores/:choreId/completions/:completionId` | none | 200 the record; 401; 403; 404 `Household not found` / `Chore not found` / `Completion not found` |

Data model unchanged. New configuration: `firestore.indexes.json`. No new dependency.

UI: `/history` shows the newest completions under day headers, more as the user scrolls, an end text, and the loading, empty and error states.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/history-api.test.js` | 3 completions (two with the same `doneAt`) come newest first, ties by ID desc; records have no `previous` or `applied`; `next: null` | R1 | new |
| T2 | same | 25 completions, `limit=20`: page 1 has 20 and a `next`; page 2 with `after` has the other 5, no repeat or gap, `next: null` | R2 | new |
| T3 | same | `?roomId=` returns only that room's completions, for a room that has no room document (deleted, D61); `roomId` and `uid` together → 400 `fields.filter` | R3 | new |
| T4 | same | table: tampered `after`, `after` with padding, `limit=0`, `limit=51`, `limit=abc`, `roomId=a%2Fb`, repeated `roomId` → 400 with `fields`; a store whose `listCompletions` throws is never called | R4 | new |
| T5 | same | no token 401, non-member 403, unknown household 404 | R5 | new |
| T6 | same | the POST's `Location` answers 200 with the same record; an unknown completion ID of a valid shape → 404 | R6 | new |
| T7 | same | `firestore.indexes.json` has `room.id`, `chore.id` and `by.uid` each with `doneAt` DESCENDING; `firebase.json` references it | R7 | new |
| T8 | `web/src/stores/__tests__/history.spec.js` | `load` sets completions, `next`, `timezone`; `loadMore` sends the encoded `after` and appends; a failed `loadMore` rejects and keeps the rows; `days` groups by the household's zone (23:30 UTC on 1 Dec is 2 Dec in Europe/Bucharest) | R8, R9, R12 | new |
| T9 | `web/src/views/__tests__/HistoryView.spec.js` | loaded: day headers and rows with the translated status; a `load` emit with a `next` calls `loadMore` once and `done("ok")`; with `next: null` `done("empty")` and no request, end text shown | R8, R9 | new |
| T10 | same | first page error: reason and Retry reloads; later page error: error slot with reason, rows stay, Retry loads again; empty state | R12 | new |

In jsdom there is no `IntersectionObserver`, so T9 and T10 emit `load` from the `VInfiniteScroll` component (`findComponent(VInfiniteScroll).vm.$emit("load", { side: "end", done })`).

Existing tests to run again: all, especially `completions-api.test.js`, `room-completions.test.js`, the router tests and `TodayView.spec.js`.

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint`; `npm --prefix web run build`. Manual (task-testing): seed, open `/history`, scroll to the end; expect day headers, one page-2 request, then the end text.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| `TODO(TD-history-infinite-scroll-1)` in `HistoryView.vue`: no room or person filter, no chore link or chip (R10, R11) | increment budget (user's choice); the API already filters | `history-filters-ui` |
| Closed: TD-web-layout-shell-1 (placeholder deleted), TD-completions-api-F1 (GET for one completion) | | this task |

## Size

- Production code: about 300 changed lines in 9 code files (validation ~45, store module ~30, routes ~30, web store ~65, view ~95, row ~40, router ~5, plus ~17 deleted lines in `PlaceholderView.vue`), plus the JSON: indexes ~25, `firebase.json` 1, 4 locale files ~40. New runtime dependencies: none.
- Increment budget: fits, tight. If development passes about 300 code lines, the page-1 Retry button reuses `BaseState` only and the row drops the minutes text first.

## Risks

- Firestore needs the composite indexes in production, and the emulator does not check them: T7 checks the file; `deploy` deploys it.
- `startAfter` with a document ID string on a subcollection query: the Admin SDK accepts a plain ID for `FieldPath.documentId()` in a collection query (not a collection group); T2 proves it on the emulator.
- A completion for an earlier day has `doneAt` at local noon (D74), so its row shows 12:00: acceptable for MVP; recorded as a known issue by the developer if testing finds it confusing.
- `VInfiniteScroll` triggers on intersection, which jsdom lacks: covered by emitting `load` in tests and by the manual test.
