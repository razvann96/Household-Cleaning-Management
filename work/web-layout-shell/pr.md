---
task: web-layout-shell
artifact: pr
branch: web-layout-shell
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/7
---

# feat(web): add the responsive app shell

## Summary

The web app gets a calm, mobile-first shell built with Vuetify 4: a sidebar from 960px wide up and a bottom navigation below it, with the four main pages (Today, Rooms, History, Settings) as placeholders. The language switcher moves into the navigation. Later pages plug into this shell. Unknown paths show a translated not-found page, which closes KI-web-foundation-1.

## Changes

- Dependencies: `vuetify` (the only new runtime dependency) and `vite-plugin-vuetify` (dev tool); `vitest.config.js` inlines `vuetify` and `vitest.setup.js` stubs `ResizeObserver` for jsdom.
- `web/src/plugins/vuetify.js` and `main.js`: Vuetify with a 960px mobile breakpoint and a light theme (primary `#2F6F6A`, AA contrast checked).
- `web/src/components/AppNavigation.vue` and `App.vue`: `v-app` shell with a sidebar or a top bar plus a bottom navigation, one items array, four inline-SVG icons (no icon dependency), `aria-current="page"` on the current link, the language switcher inside the navigation.
- `web/src/components/BasePage.vue` and `BaseState.vue`: page frame (title and content) and a loading, empty or error state with the right ARIA role.
- `web/src/router/index.js`: four lazy routes (`/`, `/rooms`, `/history`, `/settings`) and a catch-all; views `PlaceholderView.vue`, `NotFoundView.vue`.
- `web/src/views/SettingsView.vue`: the API health check moved here from `HomeView.vue` (removed), shown as a "system status" block.
- Locales `nav`, `states` and `pages` in Romanian and English; `home` removed.
- Tests: `App.spec.js` rewritten (layouts, `aria-current`, routes, not-found, language), `BaseState.spec.js`, `SettingsView.spec.js` (moved from `HomeView.spec.js`).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix web run lint
npm --prefix web run build
```

Manual checks (from the test report): start `npm --prefix api run dev` and `npm --prefix web run dev`, open `http://localhost:5173/rooms`.

- At 1280px: sidebar with four links (icon and label), no bottom bar, only Rooms is bold with `aria-current="page"`.
- At 360px: bottom bar with four links (90 x 64px), top bar with the language buttons, no horizontal scroll; the switch happens between 959px and 960px.
- `/settings` shows the system status; with the API stopped it shows "API-ul nu răspunde".
- `/nope`: not-found message and a link back to Today inside the shell.
- Choosing EN or RO changes the labels, page titles and `<html lang>`.

Results: web 26 passed, API 31 passed, lint clean, build succeeds, 0 vulnerabilities in runtime dependencies.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- TD-web-layout-shell-1: one `PlaceholderView` serves Today, Rooms and History with a "coming soon" state; removed by `today-ui`, `rooms-chores-views` and `history-infinite-scroll`.
- TD-web-layout-shell-2: Settings holds only the system status block; removed by `member-settings-ui`.

## Follow-ups

- web-theme: a custom Vuetify theme and dark mode, if wanted after the first pages exist.
- Known issue (minor): on a cold Vite cache the first dev page load logs `504 (Outdated Optimize Dep)` for two Vuetify components; the next load is clean.
