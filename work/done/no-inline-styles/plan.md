---
task: no-inline-styles
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: A shared plain-list class instead of inline styles

## Summary

A new global stylesheet `web/src/styles/utilities.css` defines `.plain-list` (no bullets, no padding) and is imported once in `main.js`. The six `<ul>` lists that use `class="pa-0" style="list-style: none"` switch to `class="plain-list"` (keeping `mb-4`). ESLint gets `vue/no-static-inline-styles` as an error so a new static `style="…"` fails lint (VUE-9).

## Context

- `web/src/main.js`: imports `./plugins/vuetify`, which imports `vuetify/styles`; no app CSS is imported yet.
- `node_modules/vuetify/dist/vuetify.css`: every Vuetify rule sits in a cascade layer (`vuetify-core`, `vuetify-utilities`, …). Unlayered app CSS wins over layered normal rules whatever the import order, so `.plain-list` needs no `!important`; the import still goes after the Vuetify plugin (scope constraint).
- `pa-0` is `padding: 0 !important` in `vuetify-utilities`; `.plain-list { padding: 0 }` replaces it and beats the browser's `ul { padding-inline-start: 40px }`.
- `eslint-plugin-vue` 10.11.x ships `dist/rules/no-static-inline-styles.js`; default options (`allowBinding: false`) report static `style` only, not `:style` bindings (none exist).
- `web/eslint.config.js`: the block `app/project-rules` comes last so oxlint and prettier configs cannot switch its rules off (JS-10).
- No unit or e2e test refers to `pa-0`, `list-style` or the inline style (`grep` in `src/**/__tests__`, `e2e/`).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/styles/utilities.css` | create | the `.plain-list` rule (R1) |
| 2 | `web/src/main.js` | modify | import the stylesheet once (R1) |
| 3 | `web/eslint.config.js` | modify | turn on `vue/no-static-inline-styles` (R3) |
| 4 | `web/src/components/RoomCheckoffDialog.vue` | modify | line 147: `class="plain-list mb-4"`, no `style` (R2) |
| 5 | `web/src/components/RoomChores.vue` | modify | lines 42–46: `class="plain-list"`, no `style` (R2) |
| 6 | `web/src/views/ChoresView.vue` | modify | line 57 (R2) |
| 7 | `web/src/views/HistoryView.vue` | modify | line 100 (R2) |
| 8 | `web/src/views/TodayView.vue` | modify | lines 168 and 185 (R2) |

## Steps

### Step 1. The stylesheet

Create `web/src/styles/utilities.css`:

```css
/* App-wide utility classes. Unlayered, so they win over Vuetify's layered rules. */

/* A list without bullets or indentation, for lists of rows and cards. */
.plain-list {
  list-style: none;
  padding: 0;
}
```

### Step 2. Import it

In `web/src/main.js`, after the `./plugins/vuetify` import (which pulls in `vuetify/styles`) and before `./router`, add `import "./styles/utilities.css";` — kept in the import block, not after `createApp`. Prettier keeps the order.

### Step 3. Replace the inline styles

In each of the six `<ul>` elements, remove `style="list-style: none"` and replace `pa-0` with `plain-list`; keep every other attribute (`v-if`, `mb-4`). `RoomChores.vue` collapses to `<ul v-if="chores.byRoom(room.id).length" class="plain-list">` if prettier fits it on one line; run `npm --prefix web run format` or let `lint:prettier` say.

### Step 4. The lint rule

Add to the `rules` of the `app/project-rules` block in `web/eslint.config.js`:

```javascript
      // No static style attributes: shared rules go in src/styles/utilities.css (no-inline-styles).
      "vue/no-static-inline-styles": "error",
```

### Step 5. Check

Run the commands below; then the manual checks C1–C3.

## Interfaces and data

- UI: none visible; the six lists look as before (no bullets, no left padding, `mb-4` margin kept).
- New CSS class `plain-list` for any future unstyled list.
- No API, data model, configuration or dependency change.

## Tests

No new automated test: the change is presentation and lint configuration; the requirements are checked by the build, a search and lint (one test per requirement would only re-assert the CSS text).

| ID | File / command | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| C1 | `npm --prefix web run build`, then `grep -l "\.plain-list" web/dist/assets/*.css` | the built CSS contains `.plain-list` | R1 | new (manual) |
| C2 | `grep -rn 'style="' web/src` | no output | R2 | new (manual) |
| C3 | in `web/`: `printf '<template><p style="color: red">x</p></template>\n' \| npx eslint --stdin --stdin-filename src/Probe.vue` (nothing is written to disk) | reports `vue/no-static-inline-styles` as an error, exit code 1 | R3 | new (manual) |
| C4 | e2e journey and the start command, open Today, Chores, History, a room and the room check-off dialog at 360px and desktop | lists without bullets or left indent, as on `main` | R2 | manual |
| T* | all web and API specs | nothing breaks | all | existing |

Commands: lint `npm --prefix api run lint && npm --prefix web run lint` (must report nothing, R3 second half); test `npm --prefix api test && npm --prefix web run test:unit -- --run`; build `npm --prefix web run build`; e2e `npm --prefix web run test:e2e` (the journey passes through Today).

## Placeholders and tech debt

None.

## Size

- Production code: about 20 changed lines in 8 files; new runtime dependencies: none.
- Increment budget: fits.

## Risks

- `padding: 0` loses to a more specific padding rule on one of the lists: none of the six `<ul>` carries another padding class, and Vuetify's rules are layered; C4 compares against `main`.
- `--stdin-filename` outside the lint config's `files` would skip the file: C3 uses a path under `web/src/` so `app/files-to-lint` applies.

## Changes since the previous version

None (version 1).
