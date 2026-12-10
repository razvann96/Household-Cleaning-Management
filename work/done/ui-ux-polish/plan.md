---
task: ui-ux-polish
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Icons and clearer visual states

## Summary

Vuetify draws its built-in icons from `vuetify/iconsets/mdi-svg` (inline SVG paths, no font), which fixes the missing select arrows (KI-today-room-checkoff-1). One new module, `web/src/icons.js`, maps every catalog room type, appliance and action, plus the UI icons, to `@mdi/js` paths; the components only import from it. Rooms, appliances, chores, plan rows, action buttons, due chips and `BaseState` get icons, and each room card shows how many of its chores are overdue or due today. No API or data change.

## Context

- `web/src/plugins/vuetify.js`: `createAppVuetify()` factory, no `icons` option today; every spec mounts with it (TEST-4).
- `web/node_modules/vuetify/lib/iconsets/mdi-svg.js` (Vuetify 4.3.6): exports `aliases` (incl. `dropdown`, `checkboxOn/Off`, `close`, `expand`) and `mdi` (`VSvgIcon`). With `defaultSet: "mdi"`, a raw `@mdi/js` path string passed to `v-icon`, `prepend-icon` or `:icon` is drawn as a filled path.
- `web/src/svgIcon.js`: stroke-only component icons for `AppNavigation` and the check-off checkbox (D32, D108). Component icons bypass the default set, so both keep working; not changed, and `@mdi/js` paths never go through it (it sets `fill: none`).
- `VIcon` sets `aria-hidden="true"` itself when it has no click handler, so decorative icons need no extra attribute.
- Data: `room.type`, `appliance.type`, `chore.action` (nullable, `api/test/chores-write.test.js:134`), `chore.due` (`overdue`/`today`/`upcoming`); plan items are chore objects, so they carry `action` too (`api/test/plan-api.test.js:35`).
- Catalog keys: `web/src/i18n/locales/catalog/en.json` (`roomTypes` 9, `appliances` 15, `actions` 10).
- `BasePage.vue` takes only a `title` string: the room title icon needs an `icon` prop there.
- "Add chore" lives in `RoomChores.vue`; `ChoresView.vue` has no Add button and is not changed (its rows come from `ChoreRow`).
- R6 texts belong next to the existing card texts, `rooms.card.*` in `rooms/{ro,en}.json` (the scope said `pages/`).
- Existing assertions that read SVG: `TodayView.spec.js:697` (check-off checkbox paths, explicit `true-icon`/`false-icon`, unchanged) and `App.spec.js:122` (navigation `svg`).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/package.json` (+ lock) | modify | add `@mdi/js` `^7.4.47` to `dependencies` |
| 2 | `web/src/plugins/vuetify.js` | modify | `icons` option with the `mdi-svg` set (R1) |
| 3 | `web/src/icons.js` | create | the icon maps, `iconOf(kind, key)` and `UI_ICONS` (R2) |
| 4 | `web/src/components/BasePage.vue` | modify | optional `icon` prop before the title (R3) |
| 5 | `web/src/components/BaseState.vue` | modify | large state icon above the text (R8) |
| 6 | `web/src/views/RoomsView.vue` | modify | room-type icon, need indicator and edge, Add icon (R3, R5, R6) |
| 7 | `web/src/views/RoomView.vue` | modify | title icon, appliance chip icons, Rename/Delete/Add icons (R3, R5) |
| 8 | `web/src/components/RoomChores.vue` | modify | Add chore icon (R5) |
| 9 | `web/src/components/ChoreRow.vue` | modify | action icon, due chip icon, ⋮ icon, Edit/Delete icons (R4, R5, R7) |
| 10 | `web/src/components/PlanRow.vue` | modify | action icon, due chip icon, Done icon, ⋮ icon (R4, R5, R7) |
| 11 | `web/src/i18n/locales/rooms/{en,ro}.json` | modify | `rooms.card.overdue`, `rooms.card.today` (R6) |
| 12 | `web/src/__tests__/icons.spec.js` | create | T1, T2 |
| 13 | `web/src/components/__tests__/{BaseState,ChoreRow}.spec.js`, `web/src/views/__tests__/{RoomsView,RoomView,TodayView}.spec.js` | modify | T3–T8 |

## Steps

### Step 1. Dependency

`npm --prefix web install @mdi/js@^7.4.47` (runtime dependency: the paths are bundled; named imports are tree-shaken).

### Step 2. Global icon set (R1)

In `createAppVuetify()` add `icons: { defaultSet: "mdi", aliases, sets: { mdi } }` with `import { aliases, mdi } from "vuetify/iconsets/mdi-svg";`. Nothing else in the factory changes.

### Step 3. `web/src/icons.js` (R2)

Plain module, named `@mdi/js` imports only (every name below was checked in `@mdi/js` 7.4.47 `mdi.d.ts`).

| Kind | Key → icon (`mdi` prefix omitted) |
| --- | --- |
| room | kitchen SilverwareForkKnife, bathroom Shower, bedroom BedKingOutline, living-room SofaOutline, hallway Door, balcony Balcony, office Desk, kids-room TeddyBear, pantry CupboardOutline; fallback HomeOutline |
| appliance | fridge FridgeOutline, freezer Snowflake, oven ToasterOven, stove Stove, hood Fan, microwave Microwave, washing-machine WashingMachine, dishwasher Dishwasher, coffee-machine CoffeeMakerOutline, kettle KettleOutline, air-conditioner AirConditioner, radiators Radiator, windows WindowClosedVariant, curtains Curtains, mattress BedEmpty; fallback PowerPlugOutline |
| action | vacuum VacuumOutline, mop BucketOutline, dust Feather, wipe Spray, disinfect BottleTonicPlusOutline, clean-windows SprayBottle, defrost SnowflakeMelt, descale WaterOutline, change-filters AirFilter, wash-textiles TshirtCrewOutline; fallback Broom |
| UI (`UI_ICONS`) | add Plus, rename PencilOutline, edit PencilOutline, delete DeleteOutline, done Check, menu DotsVertical, overdue AlertCircleOutline, today CalendarToday, empty InboxOutline, error AlertCircleOutline |

```js
const MAPS = { room: ROOM_ICONS, appliance: APPLIANCE_ICONS, action: ACTION_ICONS };
const FALLBACKS = { room: mdiHomeOutline, appliance: mdiPowerPlugOutline, action: mdiBroom };

// A custom room or chore has no catalog key: it gets the generic icon of its kind.
// Object.hasOwn, so a key such as "constructor" never reads the prototype.
export function iconOf(kind, key) {
  const map = MAPS[kind];
  return typeof key === "string" && Object.hasOwn(map, key) ? map[key] : FALLBACKS[kind];
}

// Due chips: upcoming has none (its chip has no colour either).
export const DUE_ICONS = { overdue: UI_ICONS.overdue, today: UI_ICONS.today };
```

Export `ROOM_ICONS`, `APPLIANCE_ICONS`, `ACTION_ICONS` (for T1), `UI_ICONS`, `DUE_ICONS`, `iconOf`.

### Step 4. `BasePage` icon (R3)

Prop `icon: { type: String, default: "" }`. The `h1` gets `d-flex align-center ga-3` and `<v-icon v-if="icon" :icon="icon" size="32" />` before `{{ title }}`; the heading's text stays the title.

### Step 5. `BaseState` (R8)

Layout becomes a centred column: `d-flex flex-column align-center ga-2 py-6 text-center`, role unchanged. Above the text: `loading` keeps `v-progress-circular` (indeterminate, now `size="48"`, `aria-hidden`), the moving spinner is that state's icon; `empty` and `error` show `<v-icon :icon="UI_ICONS[type]" size="48" />`. The text stays in its own `<span>`, so `wrapper.text()` is unchanged.

### Step 6. `RoomsView` (R3, R5, R6)

- Add button: `prepend-icon="UI_ICONS.add"` (bound).
- Card title: `class="d-flex align-center ga-2"`, `<v-icon :icon="iconOf('room', room.type)" />` before the name.
- Need indicator, only when `chores.state === 'loaded'` and the room has at least one overdue or due-today chore:

```js
// The overdue and due-today counts of a room's chores; the text carries them, the edge only supports it.
function needOf(roomId) {
  const due = chores.byRoom(roomId).map((chore) => chore.due);
  const overdue = due.filter((value) => value === "overdue").length;
  const today = due.filter((value) => value === "today").length;
  const parts = [];
  if (overdue) parts.push(t("rooms.card.overdue", overdue));
  if (today) parts.push(t("rooms.card.today", today));
  return { text: parts.join(" · "), tone: overdue ? "overdue" : today ? "today" : null };
}
```

  The card gets `:class="need.tone && \`need-${need.tone}\`"` (computed once per card through a `needs` computed keyed by room ID, not called twice in the template); a `<v-card-text data-testid="room-need" class="font-weight-medium pt-0">` shows `need.text` only when `tone` is set. Only one count non-zero shows only that part; only due-today gives the `today` edge.
- Scoped CSS: `.need-overdue { border-inline-start: 4px solid rgb(var(--v-theme-error)); }`, `.need-today { … var(--v-theme-warning) }`.

### Step 7. `RoomView` and `RoomChores` (R3, R5)

- `BasePage :icon="room ? iconOf('room', room.type) : ''"`.
- Rename and Delete buttons: `prepend-icon` `UI_ICONS.rename` / `UI_ICONS.delete`; Add appliance: `UI_ICONS.add`.
- Appliance chip: `:prepend-icon="iconOf('appliance', appliance.type)"`; its menu items Rename/Delete get the same `prepend-icon`s as the buttons.
- `RoomChores` Add chore: `prepend-icon` `UI_ICONS.add`.

### Step 8. `ChoreRow` and `PlanRow` (R4, R5, R7)

- Before the title span: `<v-icon :icon="iconOf('action', chore.action)" size="20" class="text-medium-emphasis" data-testid="chore-icon" />`.
- Due chip: `:prepend-icon="DUE_ICONS[chore.due]"` (undefined for upcoming, so no icon); the text stays.
- ⋮ button: `:icon="UI_ICONS.menu"` on the `v-btn` replaces the `<span>⋮</span>`; `aria-label`, size and `data-testid` unchanged.
- `ChoreRow` menu: Edit `prepend-icon` `UI_ICONS.edit`, Delete `UI_ICONS.delete`. `PlanRow` Done: `prepend-icon` `UI_ICONS.done`, text and `aria-label` unchanged.

### Step 9. Texts (R6, VUE-5)

| Key | en | ro |
| --- | --- | --- |
| `rooms.card.overdue` | `{n} overdue` | `{n} întârziată \| {n} întârziate` |
| `rooms.card.today` | `{n} today` | `{n} azi` |

Called only with n ≥ 1, so no zero form; the two-form Romanian string gives index 0 for 1 and 1 for more (vue-i18n default rule).

## Interfaces and data

- UI only: icons on the Rooms, Room, Chores and Today pages and in every `BaseState`; Rooms cards show "N overdue · M today" with a coloured start edge.
- `BasePage` gains an optional `icon` prop (an SVG path string).
- New runtime dependency: `@mdi/js` `^7.4.47` (the task's one, per the scope). No API, data or configuration change.
- Decisions for task-doc-updates: D32 replaced (`mdi-svg` default set plus `@mdi/js` content icons through `icons.js`); D108's "global aliases" alternative is now taken, its checkbox stays as is; KI-today-room-checkoff-1 closed.

## Tests

Icons are asserted by `svg path` `d` equal to the imported `@mdi/js` constant.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `src/__tests__/icons.spec.js` | every key of the catalog's `roomTypes`, `appliances`, `actions` has its own entry (`iconOf` ≠ fallback); `iconOf("action", "vacuum")` is `mdiVacuumOutline`; `null`, `"custom"` and `"constructor"` give each kind's fallback | R2 | new |
| T2 | `src/__tests__/icons.spec.js` | a `v-select` mounted with `createAppVuetify()` renders an `svg path` whose `d` is `aliases.dropdown` without `svg:` | R1 | new |
| T3 | `RoomsView.spec.js` | a kitchen card shows `mdiSilverwareForkKnife`; a room with 2 overdue and 1 today chores reads "2 overdue · 1 today" and has `need-overdue`; a room with only upcoming chores has no `room-need` | R3, R6 | new |
| T4 | `RoomView.spec.js` | the `h1` shows the room-type icon, the fridge chip `mdiFridgeOutline`; Rename, Delete, Add appliance and Add chore each contain an `svg` and keep their text | R3, R5 | new |
| T5 | `ChoreRow.spec.js` | `action: "vacuum"` shows `mdiVacuumOutline`, `action: null` shows `mdiBroom`; an overdue chip shows `mdiAlertCircleOutline` and "Overdue"; ⋮ shows `mdiDotsVertical` and keeps its `aria-label` | R4, R5, R7 | new |
| T6 | `TodayView.spec.js` | a plan row shows its action icon, and Done contains `mdiCheck` and keeps its text | R4, R5 | new |
| T7 | `BaseState.spec.js` | `empty` and `error` show their 48 px icon with `aria-hidden="true"` above the text; `loading` shows the spinner | R8 | new |
| T8 | all web specs | still pass with the global icon set, incl. `TodayView.spec.js:697` and `App.spec.js:122` | all (TEST-7) | existing |

The RO text of R6 is covered by the existing `i18n/__tests__/locales.spec.js` key check; no extra RO test.

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build` (the bundle builds with the named imports); API untouched, its tests need no rerun. Manual: `npm --prefix web run dev`, at 360 px open Rooms, a Room, Chores, Today and the check-off dialog: icons drawn, select arrows visible, the room card edge and text legible.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | gestures are a separate task (`ui-gestures`) and need no placeholder | — |

## Size

- Production code, formatted: about 230 changed lines: `icons.js` ~100 (about 45 import lines), `RoomsView` ~40, `RoomView` ~15, `ChoreRow` ~15, `PlanRow` ~12, `BaseState` ~12, `BasePage` ~6, `vuetify.js` ~4, `RoomChores` ~1, locales ~4 each.
- Files: 10 production files (#2–#11, the locale pair counted as one, as in pwa-install), plus `package.json` with its lock. New runtime dependency: `@mdi/js`.
- Increment budget: fits, at the file limit. If the critique counts otherwise, the Add-chore icon (#8) is dropped first, as the scope allows.

## Risks

- The global set changes every Vuetify icon (select, chip close, expansion panel, snackbar): T8 runs every spec, and the manual pass checks the dialogs.
- An `@mdi/js` name that does not exist breaks the build: every name was checked in 7.4.47; the build runs in the checks.
- R8 for loading is met by the spinner itself, not a static icon: a static hourglass would read as frozen. If the critique wants a static icon, it goes beside the spinner.
- Warning-coloured edge on a white card is low contrast: the text carries the meaning, the edge only supports it.

## Changes since the previous version

—
