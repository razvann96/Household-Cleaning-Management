---
task: history-filters-ui
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: History filters in the web app

## Summary

The history store keeps one filter (`roomId`, `uid` or `choreId`, D116) and sends it with every page, so infinite scroll stays filtered. `HistoryView` reads the filter from `route.query`, loads on every filter change and writes changes with `router.replace`. A new `HistoryFilters` component holds the room select, the person select and the chore chip; it stays visible in every state, so a bad URL can be cleared. The chore row's ⋮ menu on the Room page gets a History item that opens `/history?choreId=<id>`. No API change.

## Context

- `web/src/stores/history.js`: `load()` fetches `.../completions` and the household; `loadMore()` adds `?after=`; a `generation` counter drops stale pages. Store and view tests assert the unfiltered paths exactly (`…/completions`, `…?after=a%2Fb%3D`), so they must stay byte-identical.
- `web/src/views/HistoryView.vue`: `onMounted(load)`; state chain loading → error (Retry) → empty → `v-infinite-scroll`; the `TODO(TD-history-infinite-scroll-1)` line goes.
- `web/src/components/ChoreRow.vue`: the ⋮ menu emits `edit` / `delete`; its spec mounts it without a router, so it stays router-free. `RoomChores.vue` handles the events and is mounted only by `RoomView` (inside the router).
- Stores: `rooms.load()` → `rooms` `[{ id, name }]`; `members.load()` → `members` `[{ uid, name, role }]`, `name` may be null (KI-auth-web-google-1); `chores.chores` holds the household's chores when loaded. Views call these loads `onMounted` (RoomView, MembersSettings).
- Vuetify 4.3.6 `v-select`: a model value not in `items` is shown as an item built from the raw value (`list-items.js` `transformIn`, "#4000"), and `clearable` still clears it.
- `views/__tests__/HistoryView.spec.js` mounts without a router and answers every non-completions path with the household; `RoomView.spec.js` already uses `createRouter(createMemoryHistory(), routes)`.
- Standards: VUE-2 (shared state in stores), VUE-5 (i18n), VUE-6 (44 px targets, 360 px), SEC-9 (values encoded, the API validates), TEST-3, TEST-7.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/stores/history.js` | modify | keep the filter; `filterOf(query)`; filtered page paths |
| 2 | `web/src/views/HistoryView.vue` | modify | filter from the URL, one load watch, `router.replace`, filtered-empty message, mount `HistoryFilters` |
| 3 | `web/src/components/HistoryFilters.vue` | create | room select, person select, chore chip |
| 4 | `web/src/components/ChoreRow.vue` | modify | History item in the ⋮ menu, emits `history` |
| 5 | `web/src/components/RoomChores.vue` | modify | `@history` → `router.push` to History with `choreId` |
| 6 | `web/src/icons.js` | modify | `UI_ICONS.history` (`mdiHistory`) |
| 7 | `web/src/i18n/locales/history/en.json` | modify | `history.filter.*` texts |
| 8 | `web/src/i18n/locales/history/ro.json` | modify | same keys in Romanian |
| 9 | `web/src/stores/__tests__/history.spec.js` | modify | T1 |
| 10 | `web/src/views/__tests__/HistoryView.spec.js` | modify | router in the mount helper, path-aware mock, T2–T6 |
| 11 | `web/src/views/__tests__/RoomView.spec.js` | modify | T7 |

The menu item reuses `nav.history` ("History" / "Istoric"), so the `rooms` locale files do not change.

## Steps

### Step 1. Store: one filter for every page

- Export `FILTER_KEYS = ["roomId", "uid", "choreId"]` and `filterOf(query)`: the first key in that order whose value is a non-empty string, as `{ key, value }`, else `null`. A hand-written URL with two keys keeps the first (D116); an array value (`?uid=a&uid=b`) is ignored.
- Add `filter = ref(null)`. `load(wanted = null)` sets `filter.value = wanted` before `++generation` (not `next`: that name is the cursor ref, C1); `loadMore()` reads the stored filter, never an argument (R5). Return `filter`.
- Build both paths with one helper; the value is encoded (SEC-9: a uid is not an ID-pattern value; the API answers 400 to a bad one):

```javascript
// The filter goes with every page (R5); without one the paths stay as before.
function pagePath(householdId, after) {
  const query = filter.value
    ? [`${filter.value.key}=${encodeURIComponent(filter.value.value)}`]
    : [];
  if (after !== undefined) {
    query.push(`after=${encodeURIComponent(after)}`);
  }
  const search = query.length ? `?${query.join("&")}` : "";
  return `/households/${householdId}/completions${search}`;
}
```

`load()` calls `pagePath(householdId)`; `loadMore()` calls `pagePath(householdId, next.value)`.

### Step 2. HistoryView: the URL is the filter

- `useRoute()`, `useRouter()`; `const filter = computed(() => filterOf(route.query))`.
- Replace `onMounted(() => history.load())` with one immediate watch on a string of the filter, so the first page loads once and a new query object with the same filter does not reload:

```javascript
// One load per filter (R1, R2, R4). The guard: leaving History changes the route before unmount.
watch(
  () => (filter.value ? `${filter.value.key}=${filter.value.value}` : ""),
  () => {
    if (route.name !== "history") {
      return;
    }
    moreFailure.value = null;
    history.load(filter.value);
  },
  { immediate: true },
);

// Replacing the whole query keeps one filter (R3); null clears it (R7, R8). Back leaves History (R4).
function applyFilter(wanted) {
  router.replace({ query: wanted ? { [wanted.key]: wanted.value } : {} });
}
```

- Retry calls `history.load(filter.value)`.
- Infinite scroll restarts on a filter change: `load()` sets `state = "loading"`, which unmounts `v-infinite-scroll` (the `v-else` chain), so a previous `done("empty")` cannot survive. No `key` needed.
- Put `<HistoryFilters :filter="filter" @change="applyFilter" />` between `BasePage`'s title and the state chain, outside it, so it shows while loading, on error (a malformed ID's 400) and on an empty result.
- Empty state message: `filter ? t("history.filter.empty") : t("history.empty")` (R9).
- Delete the `TODO(TD-history-infinite-scroll-1)` comment.

### Step 3. HistoryFilters component

- Props: `filter` (`Object`, default `null`). Emits `change` with `{ key, value }` or `null`.
- `onMounted`: `rooms.load()` and `members.load()` (as RoomView and MembersSettings do); a comment says why the members store is used although the history store also reads the household: it owns the member names (VUE-2). A failed load leaves its select empty, the list is unaffected.
- Room select: `v-select` `clearable`, `label` `history.filter.room`, items `rooms.rooms` as `{ title: name, value: id }`, `model-value` = `filter?.key === "roomId" ? filter.value : null`, `@update:model-value="(id) => emit('change', id ? { key: 'roomId', value: id } : null)"`. Person select: the same with `uid`, title `name ?? t("history.filter.noName")`.
- Unknown value (deleted room, former member, items not loaded yet): add one item for the current value with the generic title `history.filter.unknown`, so the select never shows a raw ID; it can still be cleared. A small helper in the component:

```javascript
// The current value stays selectable and readable when it is not among the options.
function withCurrent(items, value) {
  return value && !items.some((item) => item.value === value)
    ? [...items, { title: t("history.filter.unknown"), value }]
    : items;
}
```

- Chore chip, only when `filter?.key === "choreId"`: `v-chip closable`, `close-label` `history.filter.clearChore`, text `t("history.filter.chore", { title })`, `@click:close="emit('change', null)"`. `title`, in this order: the chore in `useChoresStore().chores` with that ID (current title; loaded when coming from the Room page), else `history.completions[0]?.chore.title` when the history state is `loaded` (the copy, D61), else `t("history.filter.someChore")` (while loading, a deleted chore on an empty result).
- Layout: `d-flex flex-wrap ga-2 mb-4`; selects `density="comfortable"`, `min-width: 12rem`, `flex: 1`, so they stack at 360 px; field and chip close targets ≥ 44 px (VUE-6). `data-testid`: `history-room`, `history-person`, `history-chore-chip`.

### Step 4. Chore row menu and Room page

- `ChoreRow.vue`: a third `v-list-item` (`min-height="44"`, `:prepend-icon="UI_ICONS.history"`, `data-testid="chore-history"`, text `t("nav.history")`) emitting `history`; add `"history"` to `defineEmits`.
- `RoomChores.vue`: `useRouter()`; `@history="router.push({ name: 'history', query: { choreId: chore.id } })"`. Push, not replace: Back returns to the Room (R6).
- `icons.js`: import `mdiHistory`, add `history: mdiHistory` to `UI_ICONS`.

### Step 5. Texts (R10)

`history.filter` in both files: `room` (Cameră / Room), `person` (Persoană / Person), `chore` (Treabă: {title} / Chore: {title}), `someChore` (o treabă / a chore), `clearChore` (Arată tot istoricul / Show the whole history), `unknown` (Nu mai există / No longer available), `noName` (Fără nume / No name), `empty` (Nicio treabă pentru acest filtru. / Nothing recorded for this filter.).

## Interfaces and data

- UI: `/history?roomId=<id>` | `?uid=<uid>` | `?choreId=<id>` (one key; the rest of the query is dropped on a change). History screen: room select, person select, chore chip. Room page: chore ⋮ → History.
- Store: `useHistoryStore().load(wanted = null)` (`{ key, value }` or `null`), `filter` state, exported `filterOf(query)` and `FILTER_KEYS`.
- Component: `HistoryFilters` (`filter` prop, `change` event). ChoreRow: new `history` event.
- API, data model, configuration: unchanged. New dependencies: none.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `stores/__tests__/history.spec.js` | `load({ key: "uid", value: "u 1" })` requests `…/completions?uid=u%201`; `loadMore` requests `…?uid=u%201&after=<enc>`; `filterOf` keeps the first key and ignores an array | R2, R5, R3 | new |
| T2 | `views/__tests__/HistoryView.spec.js` | picking Kitchen in the room select: `router.replace` called, the route query is `{ roomId: "k" }`, the first page is requested with `?roomId=k`, one first-page request per filter | R1, R4 | new |
| T3 | same | opened at `/history?roomId=k`: the request carries `roomId`, the select shows Kitchen; picking Ana in the person select leaves the query `{ uid: "u1" }` and clears the room select | R2, R3, R4 | new |
| T4 | same | at `?roomId=k` with two pages, reaching the end requests `?roomId=k&after=cursor-1`; `pageRequests()` (today it matches `${FIRST}?after=`) gets a filter-aware variant matching `${FIRST}?roomId=k&after=` | R5 | new |
| T5 | same | at `?choreId=a`: the chip names "Chore a"; closing it leaves an empty query and requests the unfiltered `FIRST` | R7, R8 | new |
| T6 | same | at `?uid=u2` with no completions: the filtered-empty message, not `history.empty` | R9 | new |
| T7 | `views/__tests__/RoomView.spec.js` | ⋮ → History on a chore row opens `/history?choreId=<id>` | R6 | new |
| T8 | `i18n/__tests__/locales.spec.js` | Romanian and English have the same keys | R10 | existing |
| T9 | `HistoryView.spec.js`, `history.spec.js`, `ChoreRow.spec.js`, `RoomView.spec.js` | every existing test still passes | TEST-7 | existing |

Test helper changes in `HistoryView.spec.js`: `mountHistory(locale, url = "/history")` creates `createRouter({ history: createMemoryHistory(), routes })`, pushes `url`, awaits `isReady()` and installs the router; `answer()` returns `ROOMS` (`[{ id: "k", name: "Kitchen" }]`) for `…/rooms`, the household (with `members`: `u1` Ana, `u2` Dan) for `/households/h1`, and matches the first page by `path.split("?")[0] === FIRST` with no `after`. Select options are picked through the `v-select`'s `update:modelValue` or its menu items in `document.body`, as the existing menu tests do.

Commands: `npm --prefix web run test:unit -- --run`; `npm --prefix web run lint` (must report nothing); `npm --prefix web run build`. The API suite is not touched; run the full `test` once before handoff. Manual check: `start`, open `/history?roomId=<id>`, reload (filter kept), pick a person (room clears), Back (leaves History), ⋮ → History on a Room page chore, at 360 px.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | TD-history-infinite-scroll-1 is resolved by this task | — |

## Size

- Production code: about 170 changed lines in 8 files (store ~25, view ~30, HistoryFilters ~85, ChoreRow ~10, RoomChores ~5, icons 2, locales ~12 × 2); new runtime dependencies: none
- Increment budget: fits

## Risks

- The route watch fires while leaving History: guarded by `route.name !== "history"`.
- Rooms or members fail to load: the select is empty or shows "No longer available" for the current value; the list still loads and the filter can be cleared.
- A malformed ID in the URL: the API's 400 shows the existing load error; the filter bar stays outside the state chain, so clearing recovers.
- The chip's title while the first page loads is the generic "a chore" unless the chores store holds the chore: accepted, no extra request.
- Existing HistoryView tests break when the view uses `useRoute`: the mount helper installs a memory router (T9).

## Changes since the previous version

| Change | Reason |
| --- | --- |
| `load(next = null)` renamed to `load(wanted = null)` (Step 1, Interfaces); `applyFilter(wanted)` likewise | C1: the parameter shadowed the `next` cursor ref |
| Comment on why `HistoryFilters` uses the members store | critique suggestion |
| T4 names the filter-aware `pageRequests()` variant | critique suggestion |
