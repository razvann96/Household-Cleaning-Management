---
task: web-theme
artifact: pr
branch: web-theme
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/49
---

# feat(web): custom theme, dark mode and card-style list rows

## Summary

The app gets a custom teal + terracotta palette checked for WCAG AA, a dark theme chosen automatically from the device's colour scheme, and list rows (All chores, Room, Today, History) shown as separate tinted cards. A chore's details become short icon-labelled items and its room a chip link; the navigation and the language switcher use theme colours, and the PWA `theme_color` follows the primary.

## Changes

- One palette module for the app and the manifest: `web/src/theme.js` (`THEMES`: light and dark, nine base colours each; Vuetify computes the `on-*` colours)
- Vuetify follows the device: `web/src/plugins/vuetify.js` (`defaultTheme: "system"`, `themes: THEMES`)
- Manifest colours from the theme: `web/vite.config.js` (`theme_color` `#2A6762`, `background_color` `#F8FAF9`)
- Chore detail icons: `web/src/icons.js` (`META_ICONS`, named `@mdi/js` imports)
- Card rows (`v-card tag="li"`, `surface-light`, rounded, thin border, 8 px gap): `ChoreRow.vue`, `PlanRow.vue`, `HistoryRow.vue`; `RoomChores.vue` list without indent or marker
- Chore meta items with `aria-hidden` icons and the room as a `secondary` chip inside a 44 px `RouterLink`: `ChoreRow.vue`
- Tinted drawer and bottom bar, current page in primary and bold: `AppNavigation.vue`
- Language switcher active button in `primary` / `on-primary`, no hard-coded colours left in components: `LanguageSwitcher.vue`
- Tests: `web/src/plugins/__tests__/vuetify.spec.js` (contrast of every role in both themes; dark device → dark theme), `ChoreRow.spec.js` (meta items with hidden icons)
- Size: 10 production files, +151 / -42 lines; no new dependency

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (done in task-testing, light and dark at 360 px and 1280 px):

- Switch the device scheme (dev tools → Rendering → `prefers-color-scheme`): the app follows it on load and without reload.
- All chores, Room, Today and History: each row is a separate card with a gap; chore details are icon items; the room chip opens the Room page.
- Navigation: tinted surface, current page in primary and bold; the language switcher's active button is readable in both themes.
- After `npm --prefix web run build`, `web/dist/manifest.webmanifest` has `theme_color` `#2A6762`.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (API 234, web 276, e2e 1; lint and build clean) |

## Tech debt

- None

## Follow-ups

- theme-switcher: a Light / Dark / System choice in Settings, saved on the device.
- room-freshness-tiles: room cards coloured by how up to date they are (brief v2).
