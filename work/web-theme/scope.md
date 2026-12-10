---
task: web-theme
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: web-theme
roadmap_item: web-theme
---

# Scope: Custom theme, dark mode and card-style list rows

## Goal

The app looks calm but alive: a custom teal + warm-accent palette, a dark theme that follows the device, and list rows (All chores, Room, Today, History) that sit on their own cards with short icon-labelled details instead of one wrapped text line.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A custom light theme: teal primary, warm secondary (coral/amber), tinted background and surfaces, tuned error, warning, success and info | Given the app in light mode, when any page renders, then every text/background pair of the theme reaches WCAG AA (4.5:1 body text, 3:1 large text and UI parts) |
| R2 | A dark theme with the same roles, chosen automatically from the device's colour scheme (`defaultTheme: "system"`) | Given a browser with `prefers-color-scheme: dark`, when the app opens, then the dark theme is active, with the same AA contrast as R1 |
| R3 | The navigation (desktop drawer, mobile bottom bar) uses the theme's colours: a tinted surface and a primary-coloured active item | Given either layout in either theme, when a page is open, then its navigation item is marked by colour and by Vuetify's active state, not by colour alone |
| R4 | Each chore row (All chores page, Room page) is a rounded, softly tinted card with space between rows | Given a list of chores, when it renders, then each row is a separate surface with a visible gap to the next |
| R5 | Each Today plan row and History row uses the same card style | Given Today's plan or History, when it renders, then each row is a separate surface as in R4 |
| R6 | A chore row's details are short meta items with a small icon each: minutes, effort, repeat, last done, importance (overview) | Given a chore, when its row renders, then each detail is its own item with an `aria-hidden` icon and its existing translated text |
| R7 | On the All chores page the room is a small chip linking to the room, not an underlined link | Given a chore with a room, when the chip is clicked, then the Room page of that room opens |
| R8 | No hard-coded colours remain in components; the language switcher's active style uses theme colours | Given the dark theme, when the language switcher renders, then its active button is readable (AA) |
| R9 | The PWA `theme_color` matches the new primary | Given a build, when the manifest is read, then `theme_color` equals the light theme's primary |

## Out of scope

- A Light / Dark / System choice in Settings (follow-up `theme-switcher`).
- Room tiles coloured green to red by freshness (brief v2; needs new data).
- New data, API changes, new pages or text changes beyond the meta items' layout.
- The Room check-off dialog's list and the dialogs' styling (they inherit the theme only).
- Gestures (`ui-gestures`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Card per row (`v-card` tonal/flat surface, gap) | clear separation, fits 2–3-line rows, same on mobile and desktop | more vertical space | chosen (user) |
| One grouped surface with inset dividers | denser, classic list look | less lively, user found flat lists bland | rejected |
| Dividers only | smallest change | still bland | rejected |
| Teal + warm accent | keeps the existing identity and the calm brief, adds warmth | — | chosen (user) |
| Sage + terracotta / indigo + mint | fresh look | breaks the current identity (logo, PWA colour) | rejected |
| Dark mode by system preference | no new setting, Vuetify supports it | no manual override | chosen (user) |
| System + Settings toggle | user control | more files and state; over budget with the rest | follow-up |

Sources:

- https://www.mintlify.com/vuetifyjs/vuetify/concepts/theme-system
- https://www.mintlify.com/vuetifyjs/vuetify/customization/theme-configuration
- https://m1.material.io/components/lists.html
- https://medium.com/tap-to-dismiss/separating-content-3bb83b868a71

## Constraints and assumptions

- Vuetify 4.3 (installed) with its theme system; `defaultTheme: "system"` to be confirmed against the v4 docs in planning.
- `@mdi/js` icons only (D171); no new dependency.
- Colour supports meaning, never carries it alone (D172, due chips keep their text); touch targets stay 44 px (VUE-6); text stays in vue-i18n (VUE-5).
- Existing unit and e2e tests keep passing; selectors (`data-testid`) stay.

## Impact

- Code areas touched: `web/src/plugins/vuetify.js`, `web/src/icons.js`, `ChoreRow.vue`, `PlanRow.vue`, `HistoryRow.vue`, `AppNavigation.vue`, `LanguageSwitcher.vue`, `web/vite.config.js`.
- Blast radius: medium: every page's colours change; no behaviour or data change.
- Increment budget: fits (about 8 files, estimated under 250 lines, no new dependency).

## Split and placeholders

Not needed.

## Follow-ups

- theme-switcher: a Light / Dark / System choice in Settings, saved on the device.
- room-freshness-tiles: room cards coloured by how up to date they are (brief v2).

## Open questions

- None
