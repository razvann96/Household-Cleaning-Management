---
task: web-layout-shell
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Responsive app shell

## Summary

Vuetify 4 wraps the app in `v-app`. One component, `AppNavigation`, shows a permanent sidebar from 960px up and, below it, a slim top bar plus a bottom navigation; the language switcher sits in the sidebar (desktop) or the top bar (mobile). Four routes get lazy pages (one shared placeholder for Today, Rooms and History; Settings holds the moved API status), unknown paths get a not-found page, and `BasePage` and `BaseState` give later pages a common frame. All text goes through three new locale files.

## Context

- Vuetify 4.3.6, checked in the package: the default breakpoints changed (`md` 840, `lg` 1145, `mobileBreakpoint` `lg`), so the plugin sets `display.mobileBreakpoint: 960`; without it the sidebar would start at 1145px, not 960px (R2, R3).
- `v-btn :to` and `v-list-item :to` set `aria-current="page"` themselves (`lib/composables/router.js`), so R4 needs no code of ours. A component passed as `icon` is rendered as it is (`VComponentIcon`), so four inline-SVG components work without registering an icon set.
- `useDisplay()` reads `window.innerWidth` when `createVuetify` runs, and `matchMedia` only when it exists; jsdom has none, so tests set `window.innerWidth` before creating the plugin. jsdom lacks `ResizeObserver`, which the layout needs.
- `web/src/App.vue` has the header with the switcher; `HomeView.vue` has the API health check; `i18n/index.js` merges `locales/<feature>/{ro,en}.json`, one top-level key per file named after the folder, and `locales.spec.js` checks equal keys in both languages (R10).
- `docs/KNOWN_ISSUES.md` KI-web-foundation-1 (no not-found route) is closed by R6. Standards: `VUE-1`, `VUE-4` (lazy routes), `VUE-5`, `VUE-6`, `VUE-9`, `TEST-3`, `TEST-4`, `TEST-7`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/package.json` (+ lock) | modify | `vuetify` 4.3.6 (runtime), `vite-plugin-vuetify` 2.1.3 (dev) |
| 2 | `web/vite.config.js` | modify | add `vuetify()` after `vue()` (automatic component imports) |
| 3 | `web/vitest.config.js` | modify | `server.deps.inline: ["vuetify"]`, `setupFiles` |
| 4 | `web/vitest.setup.js` | create | `ResizeObserver` stub for jsdom |
| 5 | `web/src/plugins/vuetify.js` | create | `createAppVuetify()`: styles, 960px breakpoint, calm light theme |
| 6 | `web/src/main.js` | modify | `.use(createAppVuetify())` |
| 7 | `web/src/components/AppNavigation.vue` | create | sidebar or top bar + bottom navigation, the four links with icons, the switcher |
| 8 | `web/src/components/BasePage.vue` | create | `<section>` with the `<h1>` title and a slot |
| 9 | `web/src/components/BaseState.vue` | create | loading, empty or error message with the right ARIA role |
| 10 | `web/src/App.vue` | modify | `v-app`, `AppNavigation`, `v-main` with `RouterView` |
| 11 | `web/src/router/index.js` | modify | export `routes`; four lazy routes and the catch-all |
| 12 | `web/src/views/PlaceholderView.vue` | create | Today, Rooms, History: title from `route.meta.titleKey`, "coming soon" state |
| 13 | `web/src/views/SettingsView.vue` | create (`git mv` of `HomeView.vue`) | `BasePage` with the system-status block |
| 14 | `web/src/views/NotFoundView.vue` | create | not-found message and a link to Today |
| 15 | `web/src/i18n/locales/{nav,states,pages}/{ro,en}.json` | create (6) | all new text |
| 16 | `web/src/i18n/locales/home/{ro,en}.json` | delete | keys move to `pages.settings.status` |
| 17 | `web/src/views/HomeView.vue` | delete | replaced by `SettingsView.vue` |

## Steps

### Step 1. Dependencies and test setup

`npm --prefix web install vuetify@4.3.6` and `npm --prefix web install -D vite-plugin-vuetify@2.1.3`. Add `vuetify()` to `plugins` after `vue()`. In `vitest.config.js` add `server: { deps: { inline: ["vuetify"] } }`, and `setupFiles: ["./vitest.setup.js"]`; the setup file does `vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })`. Run the existing tests and the build before going on; if Vite 8 rejects `vite-plugin-vuetify`, stop and report (see Risks).

### Step 2. Plugin and `main.js`

```javascript
import "vuetify/styles";
import { createVuetify } from "vuetify";

// A factory, not a singleton: each test builds its own instance (TEST-4).
export function createAppVuetify() {
  return createVuetify({
    // Vuetify 4 would switch at 1145px; the shell switches at 960px (R2, R3).
    display: { mobileBreakpoint: 960 },
    theme: {
      defaultTheme: "light",
      themes: {
        light: { colors: { primary: "#2F6F6A", background: "#F7F5F0", surface: "#FFFFFF" } },
      },
    },
  });
}
```

Check the text contrast of `primary` on `surface` is at least 4.5:1 (WCAG AA); adjust the hex if not. Register the plugin in `main.js` after `.use(router)`.

### Step 3. Translations (R10)

Three folders, each file with one top-level key named after the folder, same keys in `ro` and `en`:

| File | Keys |
| --- | --- |
| `nav` | `main` (the `aria-label` of the navigation), `today`, `rooms`, `history`, `settings` |
| `states` | `loading`, `empty`, `error` (default messages of `BaseState`) |
| `pages` | `comingSoon`; `today.title`, `rooms.title`, `history.title`, `settings.title`; `settings.status.{title, checking, apiWorking, uptime, apiUnreachable}` (texts and the `{seconds}` placeholder moved from `home`); `notFound.{title, message, back}` |

Romanian titles: Azi, Camere, Istoric, Setări. Delete `locales/home`.

### Step 4. Base components

- `BasePage`: prop `title` (String, required); `<section><h1>{{ title }}</h1><slot /></section>`. No `<main>`: `v-main` provides it.
- `BaseState`: props `type` (`loading` | `empty` | `error`, validated) and optional `message` (default `t("states." + type)`). Root `<div>` with `role="alert"` for `error`, `role="status"` otherwise; `loading` also shows `<v-progress-circular indeterminate size="24" aria-hidden="true" />`; the text is always visible.

### Step 5. Views

- `git mv src/views/HomeView.vue src/views/SettingsView.vue`. Wrap the content in `BasePage` (`pages.settings.title`) and a `<section>` with an `<h2>` (`pages.settings.status.title`); keep the script and the `<p role="status">` as they are, with the keys renamed to `pages.settings.status.*`. Remove the `<main>`. Add `TODO(TD-web-layout-shell-2)` where the page lacks its real content.
- `PlaceholderView`: `useRoute()`; `<BasePage :title="t(route.meta.titleKey)"><BaseState type="empty" :message="t('pages.comingSoon')" /></BasePage>`; `TODO(TD-web-layout-shell-1)` comment.
- `NotFoundView`: `BasePage` (`pages.notFound.title`), `BaseState type="empty"` with `pages.notFound.message`, and `<v-btn to="/" variant="tonal">` with `pages.notFound.back`.

### Step 6. Router (R5, R6)

`export const routes = [...]` so tests use the real table; `createRouter` uses it.

```javascript
const placeholder = () => import("../views/PlaceholderView.vue");
export const routes = [
  { path: "/", name: "today", component: placeholder, meta: { titleKey: "pages.today.title" } },
  { path: "/rooms", name: "rooms", component: placeholder, meta: { titleKey: "pages.rooms.title" } },
  { path: "/history", name: "history", component: placeholder, meta: { titleKey: "pages.history.title" } },
  { path: "/settings", name: "settings", component: () => import("../views/SettingsView.vue") },
  { path: "/:pathMatch(.*)*", name: "not-found", component: () => import("../views/NotFoundView.vue") },
];
```

### Step 7. `AppNavigation` and `App.vue` (R2, R3, R4, R7)

`AppNavigation` uses `useDisplay().mobile` (true below 960px) and `v-if`/`v-else`, so only one navigation exists in the DOM. Items are one array `{ to, label, icon }`; each icon is a functional component from one small factory (`h("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", ... }, [h("path", { d })])`) with a simple 24×24 path: sun (Today), house (Rooms), clock (History), sliders (Settings). The `v-icon` is decorative; the visible label carries the name.

```vue
<template v-if="mobile">
  <v-app-bar flat height="56">
    <v-app-bar-title>{{ t("common.appName") }}</v-app-bar-title>
    <LanguageSwitcher class="mr-2" />
  </v-app-bar>
  <v-bottom-navigation tag="nav" grow height="64" data-testid="bottom-nav" :aria-label="t('nav.main')">
    <v-btn v-for="item in items" :key="item.to" :to="item.to" class="nav-link">
      <v-icon :icon="item.icon" /><span>{{ t(item.label) }}</span>
    </v-btn>
  </v-bottom-navigation>
</template>
<v-navigation-drawer v-else permanent width="240" tag="nav" data-testid="sidebar" :aria-label="t('nav.main')">
  <v-list nav>
    <v-list-item v-for="item in items" :key="item.to" :to="item.to" :prepend-icon="item.icon" :title="t(item.label)" class="nav-link" />
  </v-list>
  <template #append><div class="pa-3"><LanguageSwitcher /></div></template>
</v-navigation-drawer>
```

Scoped style: `.nav-link[aria-current="page"] { font-weight: 700 }` (plus `:deep(.v-list-item-title)` for the sidebar), so the current page is not shown by colour alone (R4). `App.vue`: `<v-app><AppNavigation /><v-main><RouterView /></v-main></v-app>`; remove the old header and its style. `LanguageSwitcher.vue` stays unchanged.

### Step 8. Tests, then the checks in "Tests"

Write the tests below, rewrite `App.spec.js`, move `HomeView.spec.js` to `SettingsView.spec.js` (`git mv`) and rename its keys. Run lint, tests and build; start both dev servers and look at 360px and 1280px.

## Interfaces and data

UI only, no API or data change. Routes: `/` Today, `/rooms`, `/history`, `/settings`, any other path → not found. New runtime dependency: `vuetify` 4.3.6 (it brings its own `@vuetify/v0`, which is not a direct dependency of ours); new development dependency: `vite-plugin-vuetify` 2.1.3.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `src/__tests__/App.spec.js` | the app renders inside `.v-application` (width 1280, `/`) | R1 | new |
| T2 | same | width 1280: the sidebar has four links, the bottom navigation is absent | R2 | new |
| T3 | same | width 360: the bottom navigation has four links, the sidebar is absent | R3 | new |
| T4 | same | at `/rooms` only the Rooms link has `aria-current="page"`; every link has an `svg` and its text | R4 | new |
| T5 | same | `it.each` over `/`, `/rooms`, `/history`, `/settings`: the `<h1>` shows the Romanian title | R5 | new |
| T6 | same | `/nope`: the not-found message, a link to `/`, the navigation still present | R6 | new |
| T7 | same | choosing EN then RO changes the navigation labels, the page title and `<html lang>`; the text contains no raw key such as `nav.today` | R7, R10 | replaces the old language test (TEST-7: the header is gone) |
| T8 | `src/components/__tests__/BaseState.spec.js` | `empty` shows the given text with `role="status"`; `error` has `role="alert"` | R8 | new |
| T9 | `src/views/__tests__/SettingsView.spec.js` | API `ok`: status text and uptime; request fails: unreachable text | R9 | moved from `HomeView.spec.js` (keys renamed) |
| T10 | `src/i18n/__tests__/locales.spec.js` | `nav`, `states`, `pages` have equal keys in `ro` and `en` | R10 | existing (picks the new files up) |

`App.spec.js` mounts `App` with the real `routes` (memory history), `createAppI18n("ro")` and `createAppVuetify()`, after setting `window.innerWidth` (`Object.defineProperty`, restored in `afterEach`) and mocking `@/api/http.js`. Run again unchanged: `http.spec.js`, `i18n/__tests__/index.spec.js`.

Commands (`AGENTS.md`): `npm --prefix web run test:unit -- --run`; `npm --prefix web run lint`; `npm --prefix web run build` (expected: succeeds, R1). Checks with no test (jsdom has no layout): with `npm --prefix web run dev` at 360px and 1280px, the bottom links are at least 44px high, the switch happens at 960px, the current page is bold, no horizontal scroll (VUE-6); `npm --prefix web audit --omit=dev` reports nothing new.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| `TD-web-layout-shell-1`: `PlaceholderView` serves Today, Rooms and History with a "coming soon" state | the real pages are out of scope | `today-ui`, `rooms-chores-views`, `history-infinite-scroll` (each replaces its route's component) |
| `TD-web-layout-shell-2`: Settings holds only the system status | member settings are out of scope | `member-settings-ui` |

## Size

- Production code: about 260 changed lines in 10 code files (`main.js`, `plugins/vuetify.js`, `App.vue`, `router/index.js`, `AppNavigation.vue`, `BasePage.vue`, `BaseState.vue`, `PlaceholderView.vue`, `SettingsView.vue`, `NotFoundView.vue`), plus three configuration files and six translation files (data, not code); new runtime dependencies: `vuetify`
- Increment budget: fits (files at the limit, as the scope accepted; nav icons live in `AppNavigation.vue` to stay there)

## Risks

- `vite-plugin-vuetify` 2.1.3 on Vite 8 (rolldown) is untested here: the first build in step 1 tells; if it fails, stop and return to scoping (the fallback is manual component imports in the plugin file, with no extra dependency).
- Vuetify in jsdom may need more stubs than `ResizeObserver`: add each one to `vitest.setup.js` with a comment, no more.
- The Vuetify `v-list-item` title may ignore the bold on its root: the `:deep` rule covers it; the manual check at the end confirms.
- The mobile top bar is a planning decision: R3 asks for four links in the bottom bar, so the switcher has no place there. The top bar holds only the app name and the switcher.
