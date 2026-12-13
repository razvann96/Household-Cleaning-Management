---
task: no-inline-styles
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: no-inline-styles
roadmap_item: new
---

# Scope: A shared plain-list class instead of inline styles

## Goal

The six unstyled lists use one shared CSS class instead of `style="list-style: none"`, and the web lint rejects any new static inline style.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A global stylesheet `web/src/styles/utilities.css`, imported once in `main.js`, defines `.plain-list { list-style: none; padding: 0 }` | Given the built app, when any page loads, then the `.plain-list` rule is present in its CSS. |
| R2 | The six lists (RoomCheckoffDialog, RoomChores, ChoresView, HistoryView, TodayView ×2) use `plain-list` instead of `style="list-style: none"` and `pa-0`; other classes (`mb-4`) stay | Given `web/src`, when it is searched for `style="`, then nothing is found, and those lists render without bullets or left padding as before. |
| R3 | `vue/no-static-inline-styles` is turned on as an error in `web/eslint.config.js` (default options) | Given a `.vue` template with a static `style="…"` attribute, when lint runs, then it reports an error; on the current code lint reports nothing. |

## Out of scope

- Other CSS refactors (scoped styles, Vuetify utility classes, `:style` bindings — none exist today).
- Visual changes: the lists must look exactly as before.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Global `styles/utilities.css` imported in `main.js` | one shared rule; home for future utilities | one new file | chosen (user) |
| Unscoped `<style>` in `App.vue` | no new file | global rules hidden in the root component | rejected |
| Scoped style per component | no global CSS | six copies of one rule | rejected |
| A Vuetify utility class | no own CSS | Vuetify 4.3.6 has no list-style utility (checked in `vuetify/dist/vuetify.css`) | rejected |
| `v-list` instead of `<ul>` | Vuetify component | heavier markup, changes look and semantics | rejected |
| Class with list-style only, keep `pa-0` | smallest change | two classes for one idea | rejected (user chose list-style + padding) |

Sources:

- https://eslint.vuejs.org/rules/no-static-inline-styles.html
- https://vuetifyjs.com/en/styles/spacing/
- https://vitejs.dev/guide/features.html#css

## Constraints and assumptions

- eslint-plugin-vue 10.11.1 (rule available since 7.0), Vuetify 4.3.6, Vite CSS imports.
- `vuetify/styles` is imported in `plugins/vuetify.js`; `utilities.css` is imported after it so its rules are not overridden.

## Impact

- Code areas touched: `web/src/styles/utilities.css` (new), `web/src/main.js`, `web/eslint.config.js`, the 6 lists in 5 `.vue` files.
- Blast radius: low; presentation only, no logic or API change.
- Increment budget: fits (8 files, about 20 changed lines, no new dependency).

## Split and placeholders

Not needed.

## Follow-ups

- None

## Open questions

- None
