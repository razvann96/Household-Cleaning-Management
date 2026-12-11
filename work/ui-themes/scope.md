---
task: ui-themes
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: ui-themes
roadmap_item: new
---

# Scope: Colour palettes and a Light / Dark / System choice, saved in the account

## Goal

A member picks one of three colour palettes and a Light, Dark or System mode in Settings; the choice is saved in their profile, so it follows them to every device. Deploy is marked as postponed in the roadmap.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Three palettes, each in light and dark: Teal (today's, the default) and two new ones (working names Sage and Lavender) | Given any palette and mode, when the theme test runs, then every text/background pair reaches WCAG AA, as today's test checks for Teal |
| R2 | `PATCH /api/me` accepts `theme: { palette, mode }` (palette one of the three names, mode `light`, `dark` or `system`); `GET /api/me` returns it | Given a valid theme, when it is patched, then the profile returns it; given an unknown palette or mode, then the answer is 400 with a field error and nothing is saved |
| R3 | Settings has an "Appearance" section with the palette and the mode, in Romanian and English | Given Settings, when the member picks a palette or a mode, then the app changes at once and the choice is saved with `PATCH /api/me` |
| R4 | The saved theme is applied when the profile loads; without one, Teal + System (today's behaviour) | Given a profile with `{ palette: "sage", mode: "dark" }`, when the app loads after sign-in, then the Sage dark theme is active |
| R5 | A failed save keeps the previous choice and shows the existing error message | Given the PATCH fails, when the member picks a theme, then the previous theme is back and an error is shown |
| R6 | The PWA `theme_color` stays Teal's light primary | Given a build, when the manifest is read, then `theme_color` is `#2A6762` |
| R7 | Roadmap item 54 `deploy` gets the status `postponed`, with the date and the user's choice (done by task-doc-updates) | Given `docs/ROADMAP.md`, when it is read, then `deploy` shows `postponed` and is not the next planned item |

## Out of scope

- Inline CSS: replacing the 6 `style="list-style: none"` attributes and turning on `vue/no-static-inline-styles` (follow-up `no-inline-styles`, see Split).
- Moving scoped `<style>` blocks into separate files (they stay: standard SFC practice).
- A local copy of the theme to apply before sign-in or before the profile loads (sign-in page and the first moment use Teal + System).
- A per-household theme, custom user colours, room freshness colours.
- Deploying.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Palettes + mode | real choice of look, absorbs `theme-switcher` | more colours to keep at AA | chosen (user) |
| Mode only / palettes only | smaller | half of the request | rejected |
| Saved in the account (`PATCH /api/me`) | follows the member across devices; profile already holds `locale` | API change; theme applies only after the profile loads | chosen (user) |
| Saved on the device (localStorage) | no API change, no flash | differs per device | rejected |
| Vuetify themes named `<palette>-<mode>` switched with `theme.change()`; System resolved from `prefers-color-scheme` | one theme system, no CSS variables of our own | System needs a media-query listener per palette | planning confirms against Vuetify 4.3 |

Sources:

- https://www.mintlify.com/vuetifyjs/vuetify/api/composables/theme
- https://www.mintlify.com/vuetifyjs/vuetify/concepts/theme-system
- https://eslint.vuejs.org/rules/no-static-inline-styles (for the follow-up)

## Constraints and assumptions

- Vuetify 4.3 theme system; `web/src/theme.js` stays the one source of colours and stays importable by `vite.config.js`.
- No new dependency; colour never carries meaning alone (D172); text in vue-i18n (VUE-5); touch targets 44 px (VUE-6).
- The profile's stored fields are picked explicitly (API-9); `GET /api/me/export` includes the theme like the other preferences.

## Impact

- Code areas touched: `api/src/validation/users.js`, the user store's field pick, `web/src/theme.js`, `web/src/plugins/vuetify.js`, a new Appearance section in Settings, where the profile is loaded (auth store), `web/src/i18n` (ro, en).
- Blast radius: medium: every page's colours can change; behaviour and other data unchanged.
- Increment budget: fits after the split (about 9 files, estimated under 280 lines, no new dependency).

## Split and placeholders

The whole request (themes + inline CSS) is about 16 files, over the 10-file budget. This task covers the themes and the deploy status. `no-inline-styles` follows: a shared list class for the 6 `style=` attributes and the `vue/no-static-inline-styles` lint rule. No placeholder needed: the inline styles keep working until then.

## Follow-ups

- no-inline-styles: a shared class instead of the 6 `style="list-style: none"` attributes; `vue/no-static-inline-styles` in the web ESLint config.
- theme-switcher: absorbed by this task; remove it from the roadmap's follow-ups.

## Open questions

- None
