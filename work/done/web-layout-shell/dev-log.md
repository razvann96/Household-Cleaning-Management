---
task: web-layout-shell
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: web-layout-shell

## Increment 1: plan step 1. Dependencies and test setup

- Commit: `287e0e6` chore(web): add vuetify and its vite plugin
- Changes: `web/package.json`, `package-lock.json`: `vuetify` ^4.3.6 (runtime), `vite-plugin-vuetify` ^2.1.3 (dev); `vite.config.js`: `vuetify()` after `vue()`; `vitest.config.js`: `test.server.deps.inline: ["vuetify"]` (nested under `test`, as the critique advised) and `setupFiles`; `vitest.setup.js`: `ResizeObserver` stub
- Decisions: versions were installed with `npm install <pkg>@<version>`, so `package.json` has the caret form like the other dependencies; the lock file pins 4.3.6 and 2.1.3
- Tests: none added; the 13 existing tests and the build pass with the plugin on Vite 8 (the plan's main risk did not occur)
- Review focus: `vitest.config.js` and `vitest.setup.js` (the only test-environment changes)
- Deviation from the plan: none

## Increment 2: plan step 2. Plugin and `main.js`

- Commit: `8418cbb` feat(web): register the vuetify plugin with a 960px breakpoint
- Changes: `web/src/plugins/vuetify.js`: `createAppVuetify()` with `display.mobileBreakpoint: 960` and a light theme; `web/src/main.js`: `.use(createAppVuetify())`
- Decisions: contrast of `primary` `#2F6F6A` is 5.83:1 on white and 5.35:1 on the background `#F7F5F0` (WCAG AA needs 4.5:1), so the hex was kept
- Tests: none (covered by T1-T3 in increment 5)
- Review focus: the 960px breakpoint (R2, R3)
- Deviation from the plan: none

## Increment 3: plan step 3. Translations

- Commit: `2ceda1b` feat(web): add navigation, state and page translations
- Changes: `locales/{nav,states,pages}/{ro,en}.json`: all new text, same keys in both languages; `locales/home` is deleted in increment 5 together with its last user
- Decisions: none beyond the plan
- Tests: T10 (existing `locales.spec.js`) picks the three new features up: 16 tests pass
- Review focus: Romanian wording (Azi, Camere, Istoric, Setări; the not-found and "coming soon" texts)
- Deviation from the plan: none

## Increment 4: plan step 4. Base components

- Commit: `9705db4` feat(web): add BasePage and BaseState components
- Changes: `components/BasePage.vue`: `<section>`, `<h1>` and a slot; `components/BaseState.vue`: `loading | empty | error` with the `message` prop or the default from `states.*`, `role="alert"` for `error`, `role="status"` otherwise, a spinner for `loading`; `components/__tests__/BaseState.spec.js`
- Decisions: Vuetify utility classes (`text-h4`, `d-flex`, `ga-3`) are used for spacing, with no scoped CSS
- Tests: T8: an `empty` state shows the given text as `status`; an `error` state is an `alert` and shows the default text
- Review focus: the validator of `type`; the text is always visible, the spinner is `aria-hidden`
- Deviation from the plan: none

## Increment 5: plan steps 5-8. Views, router, navigation, `App.vue` and tests

- Commit: `60155ce` feat(web): add the responsive app shell and page frames
- Changes: `views/SettingsView.vue` (`git mv` of `HomeView.vue`, now in `BasePage` with an `<h2>` status block, keys `pages.settings.status.*`); `views/PlaceholderView.vue`; `views/NotFoundView.vue`; `router/index.js`: exported `routes`, four lazy routes and the catch-all; `components/AppNavigation.vue`: sidebar or top bar plus bottom navigation, one items array, four inline-SVG icons from one factory; `App.vue`: `v-app`, `AppNavigation`, `v-main` with `RouterView`; `locales/home` deleted; `__tests__/App.spec.js` rewritten; `views/__tests__/SettingsView.spec.js` (`git mv` of `HomeView.spec.js`, keys renamed)
- Decisions: `RouterView` sits in a `div.pa-4` inside `v-main` for page padding; `TODO(TD-web-layout-shell-1)` is in `PlaceholderView.vue` and `TODO(TD-web-layout-shell-2)` in `SettingsView.vue`; `App.spec.js` also checks that `<main>` exists (from `v-main`)
- Tests: T1 the app renders in `.v-application`; T2 width 1280: sidebar with four links, no bottom navigation; T3 width 360: the reverse; T4 only the current link has `aria-current="page"`, each link has an `svg` and a label; T5 `it.each` over four routes: the `<h1>` is the Romanian title; T6 `/nope`: not-found text, link to `/`, navigation present; T7 EN then RO changes labels, title and `<html lang>`, with no raw key in the text (replaces the old language test, whose header is gone); T9 `SettingsView` status tests (moved, keys renamed)
- Review focus: `AppNavigation.vue` (breakpoint branch, `aria-label` on both `nav` elements, bold rule for the current link, icon paths); `SettingsView.vue` still behaves as the old `HomeView` (R9)
- Deviation from the plan: steps 5-8 are one commit, not four: after the views move, the old `App.spec.js` (which imported `HomeView` and the `home` keys) fails until `App.vue` and the router change, and the tests must pass at every commit. No change to the result

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 26 passed, 0 failed (6 files) |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | succeeds |
| audit: `npm --prefix web audit --omit=dev` | 0 vulnerabilities |
| API tests | not run: `api/` is not touched |

## Notes for testing

- Start with `npm --prefix web run dev` (port 5173); the Settings status block needs the API (`npm --prefix api run dev`), otherwise it correctly shows "API-ul nu răspunde".
- Checked by hand in a browser (Playwright, dev server): at 1280px the sidebar shows four links and the language switcher at the bottom; at 360px the top bar shows the app name and the switcher, the bottom bar shows four links 64px high and 90px wide, no horizontal scroll, and `v-main` has 64px bottom padding so the content is not hidden; the switch happens between 959px (bottom bar) and 960px (sidebar); the current link is bold (weight 700 against 500) in both layouts.
- Visible choice for the user: on a phone the language switcher is in a slim top bar with the app name (the plan's decision; the bottom bar holds only the four links).
- The sidebar icon colour of inactive items is Vuetify's default grey; the text keeps full contrast.
