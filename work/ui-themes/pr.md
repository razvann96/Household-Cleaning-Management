---
task: ui-themes
artifact: pr
branch: ui-themes
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/54
---

# feat(ui-themes): colour palettes and a Light / Dark / System choice, saved in the account

## Summary

A member picks one of three colour palettes (Teal, the default, Sage and Lavender) and a Light, Dark or System mode in a new Appearance section of Settings. The choice is stored in the profile (`PATCH /api/me`), so it follows the member to every device; without a saved choice the app stays Teal + System, as before.

## Changes

- API: `PATCH /api/me` accepts `theme: { palette, mode }` (`api/src/validation/users.js`, `checkTheme`: exactly the two keys, known names, a rebuilt object); `GET /api/me` and `GET /api/me/export` return it through the explicit pick in `toProfile` (`api/src/db/users.js`). Anything else is 400 with `fields.theme` and nothing is saved.
- Palettes: `web/src/theme.js` holds `PALETTES` (teal, sage, lavender × light, dark, with shared status colours), `THEME_MODES` and `DEFAULT_THEME`; `THEMES` stays Teal, so the PWA `theme_color` is still `#2A6762`.
- `applyTheme(theme, choice)` in `web/src/plugins/vuetify.js` copies the chosen palette's colours into Vuetify's `light` and `dark` themes and calls `theme.change(mode)`, so System keeps using Vuetify's own `prefers-color-scheme` listener. Unknown names fall back to the default.
- Loading: `web/src/stores/household.js` keeps `theme` in the profile; `web/src/App.vue` applies it when the profile loads and resets to Teal + System on sign-out.
- Settings: new `web/src/components/AppearanceSettings.vue` (mounted by `SettingsView.vue`) with two labelled toggle groups, 44 px buttons and `aria-pressed`. A pick applies at once and is saved in the click handler; a failed save brings the previous choice back and shows the save error. Texts in Romanian and English (`web/src/i18n/locales/pages/{ro,en}.json`).
- Tests: `me.test.js`, `me-export.test.js`, `vuetify.spec.js` (WCAG AA for all 6 palette × mode pairs), `household.spec.js`, `App.spec.js`, new `AppearanceSettings.spec.js`.

Size: 10 production files, about 305 changed lines (slightly over the ~300 budget, mostly palette data in `theme.js`; accepted in the review). No new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (from `test-report.md`), with the emulators, the API and the web app running:

- Settings → Appearance: each palette in Light and Dark changes the app at once and sends one `PATCH /api/me` with `{ theme: { palette, mode } }`.
- System follows the device's colour scheme (browser dev tools → Rendering → `prefers-color-scheme`); Light stays light on a dark device.
- Reload, or sign in on another browser: the saved palette and mode are applied after the profile loads and pressed in Settings.
- Make the save fail (stop the API, then pick): the previous choice comes back with the error message.
- Sign out: the sign-in page is Teal + System.
- `npm --prefix web run build`, then `web/dist/manifest.webmanifest` has `"theme_color":"#2A6762"`.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (API 237, web 340 tests; 21 exploratory checks) |

## Tech debt

- None

## Follow-ups

- no-inline-styles: a shared class instead of the 6 `style="list-style: none"` attributes, and `vue/no-static-inline-styles` in the web ESLint config.
- theme-switcher: absorbed by this task; removed from the roadmap's follow-ups by task-doc-updates.
- deploy: roadmap status `postponed` (R7), written by task-doc-updates.
