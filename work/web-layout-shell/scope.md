---
task: web-layout-shell
artifact: scope
version: 1
status: confirmed
branch: web-layout-shell
roadmap_item: web-layout-shell
---

# Scope: Responsive app shell

## Goal

The web app has a calm, mobile-first shell: a sidebar on desktop and a bottom navigation on mobile, with the four main pages (Today, Rooms, History, Settings) as placeholders and the language switcher inside the navigation. Later pages plug into this shell.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Vuetify 4 is set up (vite-plugin-vuetify, one plugin file) and wraps the app; it is the only new runtime dependency | Given the app starts, when `App.vue` mounts, then it renders inside `v-app` and `npm --prefix web run build` succeeds |
| R2 | From 960px wide up, the shell shows a sidebar (`v-navigation-drawer`) with Today, Rooms, History, Settings | Given a wide viewport, when the shell renders, then the four links are in the sidebar and the bottom navigation is absent |
| R3 | Below 960px, the shell shows a bottom navigation (`v-bottom-navigation`) with the same four links, targets at least 44px | Given a 360px viewport, when the shell renders, then the four links are in the bottom bar and the sidebar is absent |
| R4 | Each link has an icon and an always-visible text label; the current page is marked with `aria-current="page"` and not by colour alone | Given the route `/rooms`, when the shell renders, then only the Rooms link has `aria-current="page"` |
| R5 | The routes `/` (Today), `/rooms`, `/history`, `/settings` show lazy-loaded placeholder pages, each with a translated title | Given a path, when it is opened, then the page shows its title in the active language |
| R6 | Any unknown path shows a translated not-found page inside the shell, with a link to Today (closes KI-web-foundation-1) | Given `/nope`, when it is opened, then the not-found message and the link to `/` are shown |
| R7 | The language switcher moves from the header into the navigation and keeps its behavior | Given the shell, when RO or EN is chosen, then the navigation labels and the page title change language |
| R8 | Reusable `BasePage` (title + content area) and `BaseState` (loading, empty or error message) components | Given `BaseState` with `type="empty"`, when it renders, then it shows the given text with the right ARIA role |
| R9 | The API health check (HomeView) moves into Settings as a "system status" block; `HomeView` is removed | Given `/settings` with the API answering `ok`, when it renders, then the status text and uptime are shown |
| R10 | All new text is in Romanian and English (`nav`, `states`, `pages` locale files, same keys in both) | Given the shell, when it renders in either language, then no raw message key appears |

## Out of scope

- Real content of Today, Rooms, History and Settings pages (later tasks; Rooms is `rooms-chores-views`).
- Sign-in, route guards, the signed-in user in the navigation (`auth-web-google`).
- Forms, dialogs and inputs; Vuetify's own components are used directly where needed.
- Dark mode and a custom theme beyond a calm colour palette.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Vuetify 4 (4.3.6) | The professor's recommendation; ready `v-navigation-drawer`, `v-bottom-navigation`, `useDisplay` breakpoints | Heavy runtime dependency; its own look; Vitest needs it inlined | chosen (user decision) |
| Tailwind v4 + own components | Dev-only dependency, light | Everything built by hand; not the recommended route | rejected |
| Plain CSS | No dependency | Most hand-written CSS | rejected |
| Icons: Vuetify default (`@mdi/font` or `@mdi/js`) | Ready icons | A second runtime dependency, over the budget | rejected |
| Icons: four own inline SVG components, registered as a Vuetify custom icon set | No dependency, tiny | Only the icons we draw | chosen |
| Icons: `lucide-vue-next` | Large set | A second runtime dependency | rejected (budget) |

Sources:

- Course assignment (Vuetify recommended, hand-made layout not penalised): https://mihai-gheorghe.gitbook.io/tic/evaluation/individual-assignment
- Vuetify: https://vuetifyjs.com/ (npm `vuetify` 4.3.6, peer `vue ^3.5`; `vite-plugin-vuetify` 2.1.3, a development tool)
- Vuetify custom icon sets: https://tessl.io/registry/tessl/npm-vuetify/3.9.0/files/docs/icons.md

## Constraints and assumptions

- Existing stack: Vue 3.5, Vue Router 5, Pinia 4, vue-i18n 11, Vite 8, Vitest 4 (jsdom); standards `VUE-1`, `VUE-5`, `VUE-6`, `VUE-9`.
- Vuetify's own text (aria labels) is not used; all text goes through vue-i18n.
- Vitest may need `server.deps.inline: ["vuetify"]` and a `ResizeObserver` stub for jsdom; the plan decides.
- Vuetify adds no new runtime dependency besides itself; `vite-plugin-vuetify` is a development tool.

## Impact

- Code areas touched: `web/package.json`, `web/vite.config.js`, `web/vitest.config.js`, `web/src/main.js`, `App.vue`, `router/index.js`, `plugins/vuetify.js`, new components (`BasePage`, `BaseState`, nav icons), views (`PlaceholderView`, `SettingsView` from `HomeView`, `NotFoundView`), `i18n/locales/{nav,states,pages}`, the tests of App and HomeView.
- Blast radius: medium; every page goes through the new shell, and the build and test setup change.
- Increment budget: fits, borderline on files (about 10-12); one shared `PlaceholderView` serves Today, Rooms and History to stay near 10; no production line count near 300.

## Split and placeholders

Not needed.

## Follow-ups

- web-theme: a custom Vuetify theme and dark mode, if wanted after the first pages exist.

## Open questions

- None
