---
task: chores-list-filters
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Filters on the All chores page

## Summary

A pure module `choreFilters.js` parses the filters from the URL query (`room`, `assignee`, `due`), writes them back and filters the loaded chores; `ChoresView.vue` renders `sortChores(filterChores(...))`. A new `ChoreFilters.vue` shows a room select, an assignee select and due-state filter chips, with options built from the chores store only (no request). The URL stays the only copy, written with `router.replace` (as D119, D211). A filtered-empty state offers Clear filters, which keeps `sort`.

## Context

- `web/src/choreSort.js`: the pattern to follow: pure parse/format, first value of a repeated key, unknown values dropped (R8 of chores-multi-sort).
- `web/src/views/ChoresView.vue`: computed `criteria` from `route.query.sort`, `setCriteria` with `router.replace({ query: { ...route.query, sort } })`; state chain loading / error / empty / loaded.
- `web/src/components/HistoryFilters.vue`: clearable `v-select`s, `withCurrent` for a value missing from the options ("No longer available", D212), 44 px clear icon and chip CSS. Its `onMounted` loads are not copied: the scope allows no new request.
- `web/src/stores/chores.js`: `chores` (each with `room` `{ id, name }` or none for an orphan, `assignee` uid or `null`, `due` `overdue`/`today`/`upcoming`/`null`) and `members` (uid → `{ name, role }`).
- `web/src/stores/auth.js`: `user.uid`, the caller, marked as You (R2).
- `web/src/components/ChoreRow.vue`: due texts `rooms.due.<state>`; a `null` due shows no badge.
- Locale keys to reuse: `rooms.due.overdue|today|upcoming`, `rooms.chore.form.pool` ("Shared pool"), `history.filter.unknown` ("No longer available"), `history.filter.noName`.
- Vue Router 4: `router.replace({ query })` replaces the whole query; a `null` value leaves a bare `?room` key, so the writer omits empty filters instead of setting them to `null`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/choreFilters.js` | create | `DUE_STATES`, `POOL`, `parseFilters`, `withFilters`, `hasFilters`, `filterChores`, `roomOptions` (pure, JS-8) |
| 2 | `web/src/components/ChoreFilters.vue` | create | room select, assignee select, due chips; `v-model` of the filters object |
| 3 | `web/src/views/ChoresView.vue` | modify | filters from the URL, filter before sort, filter bar and filtered-empty state with Clear filters |
| 4 | `web/src/i18n/locales/pages/en.json` | modify | `pages.chores.filter.*` texts |
| 5 | `web/src/i18n/locales/pages/ro.json` | modify | the same keys in Romanian |
| 6 | `web/src/__tests__/choreFilters.spec.js` | create | unit tests of the module |
| 7 | `web/src/views/__tests__/ChoresView.spec.js` | modify | page tests; fixtures gain `assignee`, `members` and the auth user |

## Steps

### Step 1. `choreFilters.js`

URL tokens: `room=<roomId>`, `assignee=<uid>` or `assignee=pool`, `due=overdue,today` (one comma-joined key, in `DUE_STATES` order; `none` = Not scheduled, a chore with `due: null`). Firebase uids are 28 characters, so `pool` cannot clash with one. A repeated key counts only by its first value, as `parseSort`. `room` and `assignee` keep any non-empty string: the module cannot know which IDs are stale, and a stale ID must still filter to an empty list (R6).

```javascript
export const DUE_STATES = ["overdue", "today", "upcoming", "none"];
export const POOL = "pool";
const KEYS = ["room", "assignee", "due"];
const first = (value) => (Array.isArray(value) ? value[0] : value);
const text = (value) => (typeof first(value) === "string" && first(value) !== "" ? first(value) : null);

export function parseFilters(query) {
  const wanted = String(text(query.due) ?? "").split(",");
  return {
    room: text(query.room),
    assignee: text(query.assignee),
    due: DUE_STATES.filter((state) => wanted.includes(state)), // canonical order, no repeats
  };
}

// The query with the filter keys replaced; other keys (sort) kept, empty filters left out (R5, R7).
export function withFilters(query, { room, assignee, due }) {
  const next = Object.fromEntries(Object.entries(query).filter(([key]) => !KEYS.includes(key)));
  if (room) next.room = room;
  if (assignee) next.assignee = assignee;
  if (due.length > 0) next.due = DUE_STATES.filter((s) => due.includes(s)).join(",");
  return next;
}
```

`hasFilters(filters)`: `room`, `assignee` or a non-empty `due`.

`filterChores(chores, filters)` returns a new array (AND across filters, OR inside `due`, R3, R4):

```javascript
export function filterChores(chores, { room, assignee, due }) {
  return chores.filter(
    (chore) =>
      (!room || chore.room?.id === room) &&
      (!assignee || (assignee === POOL ? !chore.assignee : chore.assignee === assignee)) &&
      (due.length === 0 || due.includes(chore.due ?? "none")),
  );
}
```

`roomOptions(chores, locale)`: one `{ value: id, title: name }` per distinct `chore.room?.id` (orphans skipped), sorted with one `Intl.Collator(locale)` (R1, as R5 of chores-multi-sort).

### Step 2. `ChoreFilters.vue`

- `const filters = defineModel({ type: Object, required: true })`; each change assigns a new object (`{ ...filters.value, room }`, JS-8).
- Reads `useChoresStore()` and `useAuthStore()`; no `onMounted` load.
- Room items: `withCurrent(roomOptions(chores.chores, locale.value), filters.value.room)`; `withCurrent` as in `HistoryFilters`, title `t("history.filter.unknown")` (R6).
- Assignee items: `{ value: POOL, title: t("rooms.chore.form.pool") }` first, then the members by name (`Intl.Collator(locale)`), the caller's title `t("pages.chores.filter.you", { name })`, a missing name `t("history.filter.noName")`; then `withCurrent` (R2, R6).
- Two clearable `v-select`s, `density="comfortable"`, `hide-details`, labels `pages.chores.filter.room` / `.assignee`, `data-testid` `filter-room` / `filter-assignee`; a clear emits `null`, stored as `null`.
- Due: a `div role="group" :aria-labelledby="captionId"` (as `ChoreSortBuilder`) with the caption `pages.chores.filter.due` and a `v-chip-group multiple filter column` bound one-way: `:model-value="filters.due"` and `@update:model-value="(due) => (filters = { ...filters, due })"` (not `v-model="filters.due"`, which would mutate the parsed object and emit nothing, JS-8). The group emits the array in click order; `withFilters` puts it in canonical order.
- One `v-chip` per `DUE_STATES` value, with an explicit `:value="state"` (otherwise the group selects by index), text `rooms.due.<state>` or `pages.chores.filter.none`, `data-testid="filter-due-<state>"`.
- Chip state for assistive technology (C1, R8, VUE-6, WCAG 4.1.2): Vuetify 4.3.6 renders a group chip as a `span` with `tabindex="0"` and Enter/Space handling but no role and no pressed state, and passes extra attributes to that root element. Each chip therefore gets `role="button"` and `:aria-pressed="filters.due.includes(state)"`, as the `aria-pressed` toggles in `AppearanceSettings.vue` and `LanguageSwitcher.vue`. The filter check icon stays the visual cue.

```vue
<v-chip
  v-for="state in DUE_STATES" :key="state" :value="state"
  role="button" :aria-pressed="filters.due.includes(state)"
  :data-testid="`filter-due-${state}`"
>{{ dueLabel(state) }}</v-chip>
```
- Scoped CSS (VUE-6): `.filter` flex as `HistoryFilters`; the clear icon 10 px padding (44 px target); chips `--v-chip-height: 44px`.

### Step 3. `ChoresView.vue`

```javascript
const filters = computed(() => parseFilters(route.query));
const shown = computed(() =>
  sortChores(filterChores(chores.chores, filters.value), criteria.value, locale.value),
);
// replace, not push: a filter change adds no history entry (R5), as D119.
function setFilters(next) {
  router.replace({ query: withFilters(route.query, next) });
}
```

- `setCriteria` unchanged (it already spreads `route.query`, so filters survive a sort change).
- The `chores.chores.length === 0` branch stays on the unfiltered list. The bar lives in the loaded branch, unlike D212 (History), because its options come from the loaded chores.
- Loaded branch: `ChoreSortBuilder`, then `<ChoreFilters :model-value="filters" @update:model-value="setFilters" />`, then the list of `shown`, or when `shown` is empty: `BaseState type="empty"` with `pages.chores.filter.noMatch` and a `v-btn min-height="44" data-testid="filters-clear"` that calls `setFilters({ room: null, assignee: null, due: [] })` (R7). With no filters the list is never empty here, so the button shows only after a filter.

### Step 4. Texts (VUE-5, R8)

`pages.chores.filter`: `room` ("Room" / "Cameră"), `assignee` ("Assigned to" / "Responsabil"), `due` ("Due" / "Scadență"), `none` ("Not scheduled" / "Neprogramată"), `you` ("{name} (you)" / "{name} (tu)"), `noMatch` ("No chores match the filters." / "Nicio treabă nu se potrivește filtrelor."), `clear` ("Clear filters" / "Șterge filtrele"). Same keys in both files (`locales.spec.js`).

## Interfaces and data

- UI: `/chores?sort=…&room=<roomId>&assignee=<uid|pool>&due=<state>[,<state>…]`; states `overdue`, `today`, `upcoming`, `none`. Invalid due tokens dropped; stale room/assignee shown as "No longer available" with an empty list.
- `ChoreFilters` props: `modelValue` `{ room: string|null, assignee: string|null, due: string[] }`; emits `update:modelValue`.
- No API, data model, configuration or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/choreFilters.spec.js` | `filterChores`: room; pool (`assignee: null`) vs a uid; `due` OR incl. `none`; all three combined (AND); input unchanged | R1–R4 | new |
| T2 | same | `parseFilters`: `due=bogus` → `[]`, `due=today,overdue,today` → `["overdue","today"]`, array value → first, empty `room` → `null`, unknown room ID kept; `withFilters` keeps `sort`, omits empty filters, canonical `due` | R5, R6 | new |
| T3 | same | `roomOptions`: distinct rooms, orphan skipped, `ro` collation order | R1 | new |
| T4 | `web/src/views/__tests__/ChoresView.spec.js` | opened with `?sort=-minutes&room=b&due=upcoming`: only the matching chores, in that sort order; selects show the values | R4, R5 | new |
| T5 | same | the Overdue chip has `role="button"` and `aria-pressed="false"`; after its click and the assignee select emitting `pool`: list updates, query `due`/`assignee` set, `replace` called, `push` not, the chip's `aria-pressed` is `"true"` | R2, R3, R5, R8 | new |
| T6 | same | assignee items: "Shared pool" first, the caller as "Ana (you)", others by name | R2 | new |
| T7 | same | `?sort=room&due=bogus&room=gone`: no chip on, room select shows "No longer available", empty state; Clear filters → all chores, query `{ sort: "room" }` | R6, R7 | new |
| T8 | `web/src/i18n/__tests__/locales.spec.js` | RO/EN key parity | R8 | existing |
| T9 | `ChoresView.spec.js`, `choreSort.spec.js`, every other suite | the existing tests still pass | — | existing |

Fixtures: `mockApi` returns `members: { u1: { name: "Ana" }, u2: { name: "Bob" } }` with the household; chore `a` gets `assignee: "u1"`, the others `null`; `useAuthStore(pinia).user = { uid: "u1" }` in `mountView`. Select changes are driven by `vm.$emit("update:modelValue", …)` on the `VSelect`, as `HistoryView.spec.js`.

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint`; `npm --prefix web run build`.

Manual check (TEST-8, for task-testing, jsdom has no layout): `npm --prefix web run dev` with the emulators, `/chores` at 360 px in RO and EN: each due chip and each select's clear icon measures at least 44 px in DevTools; filter labels, chips and the empty state are in the UI language; reload keeps the filters; Back after several filter changes leaves the page instead of stepping through them.

## Placeholders and tech debt

None.

## Size

- Production code: about 250 changed lines in 5 files (`choreFilters.js` ~60, `ChoreFilters.vue` ~130, `ChoresView.vue` ~25, locales ~2×16); new runtime dependencies: none
- Increment budget: fits

## Risks

- Locale keys `history.filter.unknown|noName` are shared with History: a later rewording there changes Chores too; accepted, the meaning is the same.

- `v-chip-group` emits values in click order: `withFilters` sorts them, so the URL is stable (T2).
- A uid equal to `pool`: impossible for Firebase uids (28 characters); noted in a comment.
- `ChoresView.vue` grows: still about 110 lines (VUE-1 limit 200).

## Changes since the previous version

| Change | Reason |
| --- | --- |
| Due chips get `role="button"` and `:aria-pressed`; T5 asserts `aria-pressed` before and after the click; the "verified in task-development" note removed | C1 |
| Chip group bound with `:model-value` / `@update:model-value` (new object), not `v-model="filters.due"` | critique suggestion (JS-8) |
| Each chip has an explicit `:value="state"` | critique suggestion |
| `NO_FILTERS` removed; Clear filters passes the empty object literally | critique suggestion |
| Shared `history.filter.*` keys noted as a risk | critique suggestion |
