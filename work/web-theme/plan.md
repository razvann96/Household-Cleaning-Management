---
task: web-theme
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Custom theme, dark mode and card-style list rows

## Summary

One palette module, `web/src/theme.js`, holds a light and a dark theme (teal primary, terracotta secondary, tuned status colours, all checked for WCAG AA); Vuetify uses it with `defaultTheme: "system"`, and `vite.config.js` reads its primary for the PWA `theme_color`, so the two cannot drift. Chore, plan and history rows become `v-card` list items on the tinted `surface-light`; a chore row's details become icon-labelled meta items and its room a secondary chip link. The navigation and the language switcher take theme colours.

## Context

- `web/src/plugins/vuetify.js`: `createAppVuetify()` factory (TEST-4), today a light theme only with `defaultTheme: "light"`.
- Vuetify 4.3.6 `composables/theme.js`: `defaultTheme: "system"` is supported (and is the default); the system name comes from `matchMedia("(prefers-color-scheme: dark)")`, read only when `matchMedia` exists at module load (`SUPPORTS_MATCH_MEDIA`; jsdom has none). `on-*` colours are computed (APCA) unless given; `theme.computedThemes` exposes them.
- `VIcon` renders `aria-hidden="true"` when it has no click handler, so meta icons are hidden from assistive technology without extra code (R6).
- `v-card` accepts `tag="li"`; its `display: block` removes the list marker.
- `ChoreRow.vue`, `PlanRow.vue`, `HistoryRow.vue`: each a `<li class="py-2">`; parents `ChoresView`, `TodayView`, `HistoryView` already use `<ul class="pa-0" style="list-style: none">`, `RoomChores.vue` uses a bare `<ul>` (40 px indent).
- `ChoresView.spec.js` checks `[data-testid="chore-room"]` text "Kitchen" and `href="/rooms/k"`; `ChoreRow.spec.js` mounts without a router (overview off).
- `LanguageSwitcher.vue`: the only hard-coded colours (`#1f2937`, `#ffffff`) in components.
- `vite.config.js`: manifest `theme_color: "#0f766e"`, `background_color: "#f8fafc"`; `public/logo.svg` keeps `#0f766e` (out of scope).
- Standards: VUE-1, VUE-5 (no new text), VUE-6 (44 px targets), VUE-9, TEST-3, TEST-4, TEST-7; decisions D171 (icons only via `icons.js`), D172 (colour never alone).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/theme.js` | create | `THEMES` (light, dark): the palette, one source for Vuetify and the manifest (R1, R2, R9) |
| 2 | `web/src/plugins/vuetify.js` | modify | `defaultTheme: "system"`, `themes: THEMES` (R1, R2) |
| 3 | `web/vite.config.js` | modify | `theme_color` and `background_color` from `THEMES.light` (R9) |
| 4 | `web/src/icons.js` | modify | `META_ICONS` for the chore meta items and the room chip (R6, R7) |
| 5 | `web/src/components/ChoreRow.vue` | modify | card row, meta items, room chip link (R4, R6, R7) |
| 6 | `web/src/components/PlanRow.vue` | modify | card row (R5) |
| 7 | `web/src/components/HistoryRow.vue` | modify | card row (R5) |
| 8 | `web/src/components/RoomChores.vue` | modify | `ul` without indent or marker, as on the other pages (R4) |
| 9 | `web/src/components/AppNavigation.vue` | modify | tinted drawer and bottom bar, primary active item (R3) |
| 10 | `web/src/components/LanguageSwitcher.vue` | modify | active button in `primary` / `on-primary` (R8) |
| 11 | `web/src/plugins/__tests__/vuetify.spec.js` | create | contrast and system-theme tests (T1, T2) |
| 12 | `web/src/components/__tests__/ChoreRow.spec.js` | modify | meta items test (T3) |

## Steps

### Step 1. Palette module

Create `web/src/theme.js` with a short header comment (AA checked: body text 4.5:1, UI parts 3:1; colour supports meaning, never carries it, D172). Plain object, no imports, so `vite.config.js` can import it in Node. Give only base colours; Vuetify computes the `on-*` colours.

| Role | Light | Dark |
| --- | --- | --- |
| primary (teal) | `#2A6762` | `#7CCFC4` |
| secondary (terracotta) | `#9C4524` | `#F2A77E` |
| background | `#F8FAF9` | `#0E1514` |
| surface | `#FFFFFF` | `#162120` |
| surface-light (row cards, navigation) | `#E6F1EE` | `#1E2D2B` |
| error | `#B3261E` | `#F2B8B5` |
| warning | `#8A5300` | `#F3C567` |
| success | `#256B29` | `#8BD39A` |
| info | `#1D5FA8` | `#9CC8F5` |

```javascript
export const THEMES = {
  light: { dark: false, colors: { primary: "#2A6762", /* … */ } },
  dark: { dark: true, colors: { primary: "#7CCFC4", /* … */ } },
};
```

Computed during planning (WCAG 2 formula): every role colour against its white/black `on-*` is ≥ 6.3:1; as text on its 12 % tonal tint over `surface-light` (chips, Done button, active nav item) ≥ 4.64:1 light and ≥ 5.7:1 dark; medium-emphasis text on `surface-light` 5.49:1 light, 7.79:1 dark. The primary darkens slightly from `#2F6F6A` so the tonal Done button text reaches 4.5:1 on the card.

### Step 2. Vuetify plugin

In `createAppVuetify()`, import `THEMES` and set `theme: { defaultTheme: "system", themes: THEMES }`; keep the factory, breakpoint and icons. Comment: the device's scheme chooses the theme (R2); a manual choice comes with `theme-switcher`.

### Step 3. Manifest

`import { THEMES } from "./src/theme.js";` in `vite.config.js`; `theme_color: THEMES.light.colors.primary`, `background_color: THEMES.light.colors.background`. Comment: one source with the app theme (R9).

### Step 4. Icons

Add to `icons.js` (named imports, D171):

```javascript
export const META_ICONS = {
  minutes: mdiClockOutline,
  effort: mdiLightningBoltOutline,
  repeat: mdiRepeat,
  once: mdiRepeatOnce,
  lastDone: mdiCalendarCheckOutline,
  importance: mdiFlagOutline,
  room: mdiHomeOutline, // already imported for the room fallback
};
```

### Step 5. Card rows (R4, R5)

In `ChoreRow`, `PlanRow` and `HistoryRow` replace `<li class="py-2" …>` with
`<v-card tag="li" variant="flat" color="surface-light" rounded="lg" class="pa-3 mb-2" …>` keeping every `data-testid` and the inner markup. In `RoomChores.vue` give the `ul` `class="pa-0" style="list-style: none"` as in `ChoresView`.

### Step 6. Chore meta items and room chip (R6, R7)

Replace the details `div` in `ChoreRow.vue` by a computed `meta` list and one flex row; the texts and keys stay the same (no new i18n key, VUE-5), only the ` · ` separators go.

```javascript
const meta = computed(() =>
  [
    { key: "minutes", text: t("rooms.chore.minutes", { n: props.chore.minutes }) },
    { key: "effort", text: t("rooms.chore.effort", { n: props.chore.effort }) },
    recurrence.value && {
      key: props.chore.recurrence.type === "once" ? "once" : "repeat",
      text: recurrence.value,
    },
    { key: "lastDone", text: lastDone.value },
    props.overview && importance.value && { key: "importance", text: importance.value },
  ].filter(Boolean),
);
```

```html
<div class="d-flex flex-wrap align-center gc-4 gr-1 text-body-2 text-medium-emphasis">
  <span v-for="item in meta" :key="item.key" class="d-inline-flex align-center ga-1" data-testid="chore-meta">
    <v-icon :icon="META_ICONS[item.key]" size="16" />{{ item.text }}
  </span>
  <RouterLink v-if="overview && chore.room?.id" :to="…" class="room-link" data-testid="chore-room">
    <v-chip size="small" color="secondary" :prepend-icon="META_ICONS.room">{{ chore.room.name }}</v-chip>
  </RouterLink>
</div>
```

The `RouterLink` is the 44 px touch target (VUE-6) and keeps `href` and the test ID; the chip inside is not interactive (no `to`, no click), so there is no nested control. Scoped CSS: `.room-link { display: inline-flex; align-items: center; min-height: 44px; text-decoration: none; }`. The keyboard focus ring stays the browser's on the link.

### Step 7. Navigation (R3)

- Drawer: `color="surface-light"`; `<v-list nav color="primary">` (active item text and overlay in primary).
- Bottom bar: `bg-color="surface-light"`, and `active-color="primary"` on each `v-btn`: the bar's `color` goes to every button through defaults, and `VBtn` uses `color` whether active or not; `VListItem` uses `color` only when active.
- Keep the bold `aria-current="page"` rule (not colour alone) and Vuetify's active class.

### Step 8. Language switcher (R8)

Replace the two hex values with `rgb(var(--v-theme-primary))` and `rgb(var(--v-theme-on-primary))`; keep bold and the border.

### Step 9. Tests and checks

Write T1–T3, run the commands below, then `git grep -nE "#[0-9a-fA-F]{3,8}\b" -- "web/src/**/*.vue"` must print nothing (R8).

## Interfaces and data

- UI only: rows look different; no route, text key, store, API or data change.
- New module `web/src/theme.js`: `export const THEMES = { light, dark }` (Vuetify theme definitions).
- `icons.js`: new export `META_ICONS`.
- Manifest: `theme_color` `#2A6762`, `background_color` `#F8FAF9`.
- No new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/plugins/__tests__/vuetify.spec.js` | for `light` and `dark` of `createAppVuetify().theme.computedThemes.value`: each of primary, secondary, error, warning, success, info, background, surface, surface-light against its `on-*` ≥ 4.5; each role colour as text on its 12 % tint over `surface-light` ≥ 4.5 (a 15-line WCAG helper in the spec that parses 3- and 6-digit hex: the computed `on-*` values are `#FFF` and `#000`) | R1, R2, R8 | new |
| T2 | same file | with `vi.stubGlobal("matchMedia", …matches: true)`, `vi.resetModules()` and a fresh `await import("@/plugins/vuetify.js")`, `theme.global.name.value` is `"dark"`; the stub returns `{ matches: true, addEventListener() {}, removeEventListener() {} }` (Vuetify listens for changes); `afterEach` calls `vi.unstubAllGlobals()` and `vi.resetModules()` (TEST-4) | R2 | new |
| T3 | `web/src/components/__tests__/ChoreRow.spec.js` | a chore renders 4 `chore-meta` items (minutes, effort, repeat, last done), each with an `svg` whose `v-icon` has `aria-hidden="true"` and its translated text ("5 min", "Effort 1/3") | R6 | new |
| T4 | `web/src/views/__tests__/ChoresView.spec.js` | room link text and `href="/rooms/k"`, importance shown | R6, R7 | existing |
| T5 | all web unit specs, e2e smoke | still pass (rows keep their `li` and test IDs) | all | existing |

Commands: test, lint and build from `AGENTS.md`; e2e (`npm --prefix web run test:e2e`) once, as the rows changed. Checks without a test:
- R9: after build, `grep theme_color web/dist/manifest.webmanifest` shows `#2A6762`.
- R3, R4, R5, R7 (task-testing): the running app at 360 px and 1280 px, with Playwright `emulateMedia({ colorScheme: "light" | "dark" })`: separate cards with gaps on All chores, Room, Today, History; active nav item primary and bold; room chip opens the Room page; language switcher readable.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | the theme follows the device only, as scoped | `theme-switcher` (a follow-up feature, not a placeholder) |

## Size

- Production code: about 140 changed lines in 10 files (theme.js 35, ChoreRow 45, others 3–15 each); new runtime dependencies: none
- Increment budget: fits (10 files is the limit; no further file may be added in development)

## Risks

- APCA picks an `on-*` colour other than the one assumed: T1 reads Vuetify's computed `on-*` colours, so it fails instead.
- `surface-light` is also used by some Vuetify components (field and slider backgrounds): they take the tint; checked by eye in task-testing.
- The logo (`#0f766e`) and the new primary differ slightly: accepted, the logo is out of scope.
- The chip inside the link has no hover overlay: the link's cursor and focus ring remain; acceptable for a secondary action.
- Card rows add vertical space (accepted in scope).
- The light card is only 1.1:1 against the background (soft tint, flat): if task-testing finds the rows not visibly separate, deepen `surface-light` (keeping T1) or add `border` to the card.

## Changes since the previous version

—
