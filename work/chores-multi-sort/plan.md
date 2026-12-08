---
task: chores-multi-sort
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: All chores page with multi-criteria sort

## Summary

A new signed-in page `/chores` lists every chore of the current household from the existing chores store and orders it on the client with a pure `sortChores` over an ordered list of criteria. The criteria come only from the URL query `sort`. A small builder component adds, flips and removes criteria and writes them back with `router.replace`. A fifth navigation item opens the page. There is no API or store change (D28).

## Context

- `web/src/stores/chores.js`: `load()` reads every chore (`nextDueAt`, `due`, `importance`, `minutes`, `room: { id, name }`) and the household's `timezone`; `state`/`errorStatus` as on the other pages; `dueOrder` stays the Room page's order.
- `web/src/components/ChoreRow.vue`: title, due chip (`DUE_COLORS`), minutes · effort · repeat · last done, and a ⋮ menu (D96). It has no importance or room. `ChoreRow.spec.js` mounts it without a router.
- `web/src/views/HistoryView.vue`, `RoomView.vue`: the loading / error (`reasonOfStatus`, Retry) / empty pattern with `BaseState`; `"idle"` counts as loading.
- `web/src/components/AppNavigation.vue`: one `items` array for the sidebar and the bottom navigation; icons from `svgIcon` (D32). Vuetify 4.3.6 gives bottom-navigation buttons `min-width: 80px`, so five do not fit in 360 px.
- No built-in Vuetify icon is drawn (D32, KI-today-room-checkoff-1), so the controls use text glyphs with translated `aria-label`s.
- `web/src/__tests__/App.spec.js` expects four navigation links (lines 96, 103 and 140) and two four-label lists (lines 147–160 and 180–184).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/choreSort.js` | create | pure `SORT_KEYS`, `DEFAULT_SORT`, `sortChores`, `parseSort`, `formatSort` (JS-8) |
| 2 | `web/src/components/ChoreSortBuilder.vue` | create | the criteria builder (`v-model` = criteria) |
| 3 | `web/src/views/ChoresView.vue` | create | the All chores page |
| 4 | `web/src/components/ChoreRow.vue` | modify | new opt-in prop `overview`: no ⋮ menu; importance and room link in the details line |
| 5 | `web/src/router/index.js` | modify | route `/chores` (`chores`, lazy, `requiresAuth`) |
| 6 | `web/src/components/AppNavigation.vue` | modify | Chores item after Rooms; bottom-nav width fix |
| 7–8 | `web/src/i18n/locales/nav/{ro,en}.json` | modify | `nav.chores`: "Treburi" / "Chores" |
| 9–10 | `web/src/i18n/locales/pages/{ro,en}.json` | modify | `pages.chores.*`: title, states, row and builder texts (all the page's text sits under `pages.chores`, as Settings keeps its texts under `pages.settings`) |

## Steps

### Step 1. `choreSort.js`

`SORT_KEYS = ["due", "importance", "room", "minutes"]` and `DEFAULT_SORT = [{ key: "due", desc: false }]`. A criterion is `{ key, desc }`. `sortChores(chores, criteria, locale?)` takes an optional third argument, the UI locale (`"ro"`/`"en"`), which feeds the collator. R3 names only two arguments, and without the third the collator uses the default locale. The function copies the array before sorting. `due` compares `nextDueAt`, not the `due` state. Missing values are handled before the direction flip, so they stay last in both directions (R4). The title tie-break is always ascending.

```javascript
const VALUES = {
  due: (chore) => chore.nextDueAt ?? null, // ISO strings of one format compare as dates
  importance: (chore) => chore.importance ?? null,
  room: (chore) => chore.room?.name ?? null, // an orphan chore has no room copy
  minutes: (chore) => chore.minutes ?? null,
};

function compareBy({ key, desc }, a, b, collator) {
  const [first, second] = [VALUES[key](a), VALUES[key](b)];
  if (first === second) return 0;
  // Before the flip: a missing value is last in both directions (R4).
  if (first === null || second === null) return first === null ? 1 : -1;
  const order = key === "room" ? collator.compare(first, second) : first < second ? -1 : 1;
  return desc ? -order : order;
}

export function sortChores(chores, criteria, locale) {
  const collator = new Intl.Collator(locale); // one per call, for rooms and titles (R5)
  return [...chores].sort((a, b) => {
    for (const criterion of criteria) {
      const order = compareBy(criterion, a, b, collator);
      if (order !== 0) return order;
    }
    return collator.compare(a.title ?? "", b.title ?? ""); // full ties: title, ascending (R4)
  });
}
```

`parseSort(value)` reads `route.query.sort`, which can be a string, an array (`?sort=a&sort=b`: the first entry is used) or `null`/`undefined` (JS-3). It splits the text on `,`. A leading `-` means descending. Unknown keys and keys already seen are dropped, so the first occurrence of a key wins. An empty result returns a fresh copy of `DEFAULT_SORT` (R8). `formatSort(criteria)` joins `key` or `-key` with `,` (`due,-importance`).

### Step 2. `ChoreRow.vue`: prop `overview`

Add `overview: { type: Boolean, default: false }`. When it is true:

- the ⋮ `v-menu` is not rendered (`v-if="!overview"`), because editing stays on the Room page (out of scope);
- the details line adds `· {{ importance }}` and `· <RouterLink :to="{ name: 'room', params: { roomId: chore.room.id } }">{{ chore.room.name }}</RouterLink>`, both only when the value is present (`chore.room?.id`, `chore.importance`).

The importance text is `t("pages.chores.importance", { level })`, where `level` is `t(rooms.chore.form.importanceLow|Normal|High)` from a `LEVEL_KEYS = { 1: "Low", 2: "Normal", 3: "High" }` map. With the default `false` the Room page and the existing `ChoreRow` tests are unchanged, and the `RouterLink` only renders under a router.

`DUE_COLORS` stays here. TD-today-room-checkoff-F2 stays open (see Placeholders).

### Step 3. `ChoreSortBuilder.vue`

The component uses `<script setup>` with `const criteria = defineModel({ type: Array, required: true })`, and every change assigns a new array (JS-8):

- `toggle(index)`: the same list, with that criterion's `desc` flipped;
- `remove(index)`: the list without it. The button is disabled while only one criterion is left, so the list is never empty and the default never comes back unannounced (R8 still covers an empty or invalid URL);
- `add(key)`: the list plus `{ key, desc: false }`;
- `free`: a computed of the `SORT_KEYS` not yet used. Add is disabled when it is empty, which keeps each key to at most one use (R6).

Template:

- A `div` with `role="group"` and `aria-labelledby` pointing to a visible caption "Sort by". The group wraps (`d-flex flex-wrap ga-2`).
- For each criterion, in priority order, a pair of controls:
  - a `v-btn` (`variant="tonal"`, `min-height="44"`, `data-testid="sort-toggle-<key>"`) showing `{{ index + 1 }}. {{ label }}` and an `aria-hidden` ↑ or ↓, with `:aria-label="t('pages.chores.sort.toggle', { key: label, direction })"`. `direction` is the translated "ascending" or "descending";
  - a 44 × 44 `v-btn` (`data-testid="sort-remove-<key>"`) showing an `aria-hidden` "×", with `aria-label` "Remove {key}".
- An "Add criterion" `v-menu` whose activator is a 44 px `v-btn` (`data-testid="sort-add"`) and whose `v-list` has one `v-list-item` per free key (`min-height="44"`, `data-testid="sort-add-<key>"`), as in `ChoreRow`'s menu.

Labels come from `pages.chores.sort.keys.<key>`: Due date, Importance, Room, Duration.

### Step 4. `ChoresView.vue`

The URL is the only source of truth, so there is no local copy and no watcher (back and forward work by themselves):

```javascript
const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const chores = useChoresStore();
const criteria = computed(() => parseSort(route.query.sort));
const sorted = computed(() => sortChores(chores.chores, criteria.value, locale.value));
const loading = computed(() => ["idle", "loading"].includes(chores.state)); // first render precedes onMounted

// replace, not push: a sort change adds no history entry (R7).
function setCriteria(next) {
  router.replace({ query: { ...route.query, sort: formatSort(next) } });
}

onMounted(() => chores.load());
```

The template has four branches inside `BasePage :title="t('pages.chores.title')"`:

- loading;
- error: `BaseState` with `pages.chores.error` and `:reason="reasonOfStatus(chores.errorStatus)"`, plus a Retry button (`data-testid="chores-retry"`) that calls `chores.load()`;
- empty: when `chores.chores.length === 0`, `pages.chores.empty`;
- loaded: `<ChoreSortBuilder :model-value="criteria" @update:model-value="setCriteria" />`, then `<ul class="pa-0" style="list-style: none">` with `<ChoreRow v-for="chore in sorted" :key="chore.id" :chore :timezone="chores.timezone" overview />`.

The page stays well under 200 lines (VUE-1).

### Step 5. Route and navigation

- `router/index.js`: add `{ path: "/chores", name: "chores", component: () => import("../views/ChoresView.vue"), meta: { requiresAuth: true } }` after `room` (VUE-4).
- `AppNavigation.vue`: add `{ to: "/chores", label: "nav.chores", icon: svgIcon("M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01") }` (a list) after Rooms.
- Scoped CSS: `.v-bottom-navigation .v-bottom-navigation__content > .nav-link { min-width: 0; }`. It is more specific than Vuetify's `min-width: 80px` rule, so five items fit in 360 px (72 px each with `grow`, VUE-6).

### Step 6. Translations (VUE-5)

Romanian is first, English is in brackets.

- `nav.chores`: "Treburi" ("Chores").
- `pages.chores`:
  - `title`: "Toate treburile" ("All chores");
  - `empty`: "Nicio treabă în această gospodărie." ("No chores in this household yet.");
  - `error`: "Treburile nu au putut fi încărcate." ("The chores could not be loaded.");
  - `retry`: "Încearcă din nou" ("Try again");
  - `importance`: "Importanță: {level}" ("Importance: {level}");
  - `sort.label`: "Ordonează după" ("Sort by");
  - `sort.add`: "Adaugă criteriu" ("Add criterion");
  - `sort.remove`: "Elimină {key}" ("Remove {key}");
  - `sort.toggle`: "{key}, {direction}. Schimbă direcția." ("{key}, {direction}. Change the direction.");
  - `sort.asc`: "crescător" ("ascending");
  - `sort.desc`: "descrescător" ("descending");
  - `sort.keys.due`, `importance`, `room`, `minutes`: "Data scadentă", "Importanță", "Cameră", "Durată" ("Due date", "Importance", "Room", "Duration").

## Interfaces and data

- Screen: `/chores` (name `chores`, signed-in only). Query `sort` is a comma-separated list of `due|importance|room|minutes`, each optionally prefixed with `-` (descending). It is missing or invalid → due ascending.
- Actions: add a criterion, flip a criterion's direction, remove a criterion (not the last one). Each replaces the query.
- Library: `sortChores(chores, criteria, locale?)` returns a new array; `parseSort(value)` returns `[{ key, desc }]` with at least one entry; `formatSort(criteria)` returns a string.
- Component: `ChoreRow` prop `overview` (Boolean, default `false`).
- No API, data model, configuration or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/choreSort.spec.js` | `[importance desc, minutes asc]` orders importance ties by minutes; the input array is unchanged (same order, `toEqual` a snapshot copy) | R3 | new |
| T2 | same | a never-due chore is last for due ascending and descending; two chores equal on every criterion come in title order | R4 | new |
| T3 | same | room ascending with locale `ro`: "Baie" before "Bucătărie" | R5 | new |
| T4 | same | `parseSort("room,-minutes")` gives Room ↑, Duration ↓ and `formatSort` returns the same text; `"foo,due,-due"`, `""`, `undefined` and an array give due ascending with unknown and repeated keys dropped | R7, R8 | new |
| T5 | `web/src/views/__tests__/ChoresView.spec.js` (memory-history router with the real `routes`, `get` mocked as in `HistoryView.spec.js`) | two rooms: every chore once, each row with title, due badge, minutes, importance and the room name as a link to `/rooms/<id>`, and no ⋮ menu | R1 | new |
| T6 | same | opened at `/chores?sort=room,-minutes`: the toggles read "1. Room", "2. Duration" with ↑/↓ and the rows follow that order | R7 | new |
| T7 | same | at `/chores`: add Importance, then flip it. The rows reorder by due, then importance descending; `router.replace` gets `sort=due,-importance` and `router.push` is never called | R6, R7 | new |
| T8 | same | a failed load (`ApiError` 500) shows the error with the server reason, and Retry loads again; an empty list shows the empty text | R9 | new |
| T9 | `web/src/__tests__/App.spec.js` | the sidebar and bottom-nav tests expect five links; the label lists in both languages include Chores after Rooms; `/chores` marks only the Chores link `aria-current`; a `/chores` row in the page-title `it.each` (shown in the error state too) | R2 | existing, modified because R2 adds a navigation item (TEST-7) |

`ChoreRow.spec.js` stays unchanged and runs again; `overview` is covered through T5. Commands, all from `AGENTS.md`:

- `npm --prefix web run test:unit -- --run`
- `npm --prefix web run lint`
- `npm --prefix web run build`

The API suite is not affected: no API file changes.

Manual check, with the start commands: at 360 px and at 1280 px, the five navigation items fit on one row with no horizontal scroll. In the builder, the controls wrap and are 44 px high. Back and forward after a reload keep the sort.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| None. TD-today-room-checkoff-F2 (`DUE_COLORS` copied in `RoomCheckoffDialog.vue`) stays open: fixing it needs a shared module and a change to `RoomCheckoffDialog.vue`, which takes the task to 12 files (budget 10) | budget | the next task that touches `RoomCheckoffDialog.vue` |

## Size

- Production code: about 300 changed lines in 10 files: `choreSort.js` ~55, `ChoreSortBuilder.vue` ~95, `ChoresView.vue` ~70, `ChoreRow.vue` ~20, router ~6, `AppNavigation.vue` ~12, locale files ~45. New runtime dependencies: none.
- Increment budget: fits, at the limit of 10 files.

## Risks

- Five bottom-nav items at 360 px: Vuetify's 80 px minimum width overflows → the scoped `min-width: 0` rule; checked manually at 360 px. Fallback: shorten the labels' font size in the same rule.
- `RouterLink` in `ChoreRow` without a router: rendered only with `overview`, which only `ChoresView` sets under the app router.
- Romanian collation differs by environment (ICU in Node and in the browsers): T3 uses a pair whose order does not depend on diacritics.

## Changes since the previous version

None (first version).
