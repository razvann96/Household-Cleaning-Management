---
task: ui-themes
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Colour palettes and a Light / Dark / System choice, saved in the account

## Summary

`theme.js` grows from one palette to three (Teal, Sage, Lavender), each light and dark. Vuetify keeps its two
themes `light` and `dark` and `defaultTheme: "system"`; a new `applyTheme(theme, { palette, mode })` copies the
chosen palette's colours into those two themes and calls `theme.change(mode)`, so Vuetify's own
`prefers-color-scheme` listener still serves System. The API stores `theme: { palette, mode }` in the profile;
App.vue applies it when the profile loads, and a new Appearance section in Settings changes and saves it.

## Context

- `web/node_modules/vuetify/lib/composables/theme.js` (4.3.6): `name` resolves `"system"` only to `light` or
  `dark` (`systemName`); `themes` is a ref and `computedThemes` recomputes from it, so a colour change applies at
  once. Six named themes would need our own media listener; changing the colours of `light`/`dark` does not.
- `themes.value.light` is the parsed theme (Vuetify's `variables` and extra colours merged in): only its
  `colors` keys are overwritten, never the object, or the variables would be lost.
- `web/src/theme.js`: `THEMES` (`light`, `dark`), read by `plugins/vuetify.js` and `vite.config.js` (D173).
- `web/src/App.vue`: the watch on `household.state` applies the profile's language on `"loaded"`; the uid watch
  calls `household.forget()` on sign-out. The theme goes in the same two places.
- `web/src/components/LanguageSwitcher.vue`: the pattern for "change at once, save in the handler, never in a
  watch" (D109).
- `api/src/validation/users.js` `parsePatchMeBody` and `api/src/db/users.js` `toProfile` (explicit pick, API-9);
  `GET /api/me/export` returns `getProfile`, so the theme reaches the export through `toProfile`.
- `web/src/stores/household.js` `pickPreferences`: the profile fields the web keeps.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/users.js` | modify | `checkTheme`; `theme` in `parsePatchMeBody` and its empty-body message |
| 2 | `api/src/db/users.js` | modify | `pickTheme` in `toProfile` |
| 3 | `web/src/theme.js` | modify | `PALETTES` (teal, sage, lavender × light, dark), `THEME_MODES`, `DEFAULT_THEME`; `THEMES` = Teal |
| 4 | `web/src/plugins/vuetify.js` | modify | `applyTheme(theme, choice)`; comment on D174 updated |
| 5 | `web/src/stores/household.js` | modify | keep `theme` in `pickPreferences` |
| 6 | `web/src/App.vue` | modify | apply the profile's theme on `"loaded"`, the default at sign-out |
| 7 | `web/src/components/AppearanceSettings.vue` | create | the Appearance section: palette and mode toggles, save, revert on failure |
| 8 | `web/src/views/SettingsView.vue` | modify | mount `AppearanceSettings` after the preferences section |
| 9 | `web/src/i18n/locales/pages/ro.json` | modify | `pages.settings.appearance.*` |
| 10 | `web/src/i18n/locales/pages/en.json` | modify | same keys in English |

`vite.config.js` is unchanged: `THEMES.light` stays Teal's light theme (R6).

## Steps

### Step 1. API validation and storage (R2)

In `validation/users.js`, add `PALETTES = ["teal", "sage", "lavender"]` and `MODES = ["light", "dark", "system"]`
(the API cannot import the web module; the web test T8 sends names from `theme.js`). `null` is an error: the
theme is not clearable. Add `theme: theme === undefined ? {} : checkTheme(theme)` to `collect` in
`parsePatchMeBody`, and `theme` to the "Give …" message.

```js
// Exactly { palette, mode }, both known names; a rebuilt object, never the input (SEC-9).
function checkTheme(input) {
  const error = `Give palette (${PALETTES.join(", ")}) and mode (${MODES.join(", ")})`;
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return { error };
  }
  const { palette, mode } = input;
  const valid =
    Object.keys(input).length === 2 &&
    PALETTES.includes(palette) &&
    MODES.includes(mode);
  return valid ? { value: { palette, mode } } : { error };
}
```

`includes` on a non-string is simply false, so no type check is needed before it. In `db/users.js`, add
`theme` to the destructured fields of `toProfile` and `...(theme && { theme: pickTheme(theme) })` with
`const pickTheme = ({ palette, mode }) => ({ palette, mode });`; update the comment's list of optional fields.
`updateProfile` needs no change (a map replaces the stored map, DATA-6).

### Step 2. Palettes (R1, R6)

In `theme.js`, keep the module plain data with no imports. The status colours (error, warning, success, info)
are shared by all palettes per mode, so only five colours differ. Keep every existing comment that still applies.

```js
const STATUS = {
  light: { error: "#B3261E", warning: "#8A5300", success: "#256B29", info: "#1D5FA8" },
  dark: { error: "#F2B8B5", warning: "#F3C567", success: "#8BD39A", info: "#9CC8F5" },
};
const palette = (light, dark) => ({
  light: { dark: false, colors: { ...light, ...STATUS.light } },
  dark: { dark: true, colors: { ...dark, ...STATUS.dark } },
});
export const PALETTES = { teal: palette({...}, {...}), sage: …, lavender: … };
export const THEME_MODES = ["light", "dark", "system"];
export const DEFAULT_THEME = { palette: "teal", mode: "system" };
// The default palette; vite.config.js reads THEMES.light for the manifest (R6).
export const THEMES = PALETTES.teal;
```

Teal keeps today's five values. Starting values for the new palettes (primary, secondary, background, surface,
surface-light); a quick WCAG check gave 4.6:1 or more for primary and secondary on their 12 % tint, but T4 decides:
adjust a value until it passes.

| Palette | Light | Dark |
| --- | --- | --- |
| sage | `#4A6741`, `#7D4E2D`, `#F7F9F5`, `#FFFFFF`, `#E9EFE4` | `#A9CB9B`, `#E9B98C`, `#11150F`, `#192017`, `#232B20` |
| lavender | `#5A4A8A`, `#8A3D62`, `#F9F8FC`, `#FFFFFF`, `#EDE9F6` | `#C9BBF2`, `#F3A9C6`, `#131218`, `#1C1A24`, `#272431` |

### Step 3. `applyTheme` (R3, R4)

In `plugins/vuetify.js`, export it next to the factory; `theme` is `useTheme()` in a component or
`vuetify.theme` in a test. Replace the "a manual choice comes with theme-switcher" comment.

```js
// The member's choice (ui-themes): the palette's colours go into Vuetify's light and dark themes, so
// "system" keeps resolving through Vuetify's own prefers-color-scheme listener. Only the colour keys are
// overwritten: the parsed themes also hold Vuetify's variables. Unknown or missing parts give the default.
export function applyTheme(theme, choice) {
  // hasOwn, so a key such as "toString" never resolves (as iconOf).
  const palette = PALETTES[Object.hasOwn(PALETTES, choice?.palette) ? choice.palette : DEFAULT_THEME.palette];
  const mode = THEME_MODES.includes(choice?.mode) ? choice.mode : DEFAULT_THEME.mode;
  Object.assign(theme.themes.value.light.colors, palette.light.colors);
  Object.assign(theme.themes.value.dark.colors, palette.dark.colors);
  theme.change(mode);
}
```

### Step 4. Profile in the web store and at load (R4)

- `household.js`: `pickPreferences` takes `theme` and adds `...(theme && { theme })`; update the `profile`
  comment.
- `App.vue`: `const theme = useTheme();` (from `vuetify`). In the `household.state` watch, on `"loaded"`, call
  `applyTheme(theme, household.profile?.theme)` next to the language. In the uid watch, on sign-out, call
  `applyTheme(theme, DEFAULT_THEME)` after `household.forget()`, so the sign-in page is Teal + System again
  (scope: Out of scope). A save never changes `state`, so the watch never re-applies during a pick.

### Step 5. `AppearanceSettings.vue` (R3, R5)

Rendered by SettingsView only when `household.state === "loaded"` (like `AwayPeriodSettings`), in a
`<section class="mb-6" data-testid="appearance">`.

- An `h2` "Appearance" / "Aspect"; two `v-btn-toggle`s (`mandatory`, `divided`, `variant="outlined"`), each in
  a `role="group"` labelled by a visible caption (`aria-labelledby`): Palette (Teal, Sage, Lavender) and Mode
  (Light, Dark, System). Every button shows its translated name (D172: the selected state is the toggle's
  pressed style plus the text, not the colour) and has `min-height="44"` (VUE-6). Test IDs
  `palette-<name>` and `mode-<name>`.
- `selected = ref({ ...DEFAULT_THEME, ...household.profile.theme })`, set once on mount (the component mounts only
  when loaded); the toggles show `selected.palette` and `selected.mode`.
- `choose(part, value)` in the click handler (never a watch, as D109): return when `pending` or unchanged; keep
  `previous`, set `selected`, `applyTheme(theme, selected)` at once, then `household.updateProfile({ theme })`.
  On failure: `selected = previous`, `applyTheme(theme, previous)`, and a `v-alert type="error"` (test ID
  `appearance-error`) with `pages.settings.preferences.saveError` and `t(reasonOf(error))`, as SettingsView
  shows a failed save. The alert clears on the next pick. `pending` disables both toggles.

### Step 6. Texts (VUE-5)

`pages.settings.appearance`: `title`, `palette`, `mode`, `palettes.{teal,sage,lavender}`,
`modes.{light,dark,system}`. Romanian: "Aspect", "Paletă de culori", "Mod", "Turcoaz", "Salvie", "Lavandă",
"Luminos", "Întunecat", "Ca dispozitivul". English: "Appearance", "Colour palette", "Mode", "Teal", "Sage",
"Lavender", "Light", "Dark", "Same as device".

## Interfaces and data

- `PATCH /api/me`: optional `theme: { palette: "teal" | "sage" | "lavender", mode: "light" | "dark" | "system" }`.
  200 with the profile (now with `theme`); 400 `{ error, fields: { theme } }` for a wrong shape, an unknown name,
  an extra key or `null`, with nothing written. `GET /api/me` and `GET /api/me/export` return `theme` when set.
- Firestore `users/{uid}.theme`: a map `{ palette, mode }`, absent until first saved. No migration.
- Web: `applyTheme(theme, choice)`, `PALETTES`, `THEME_MODES`, `DEFAULT_THEME`. No new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/me.test.js` | PATCH a valid theme with an unknown field: 200, GET returns `{ palette, mode }` only | R2 | new |
| T2 | `api/test/me.test.js` | unknown palette, unknown mode, an extra key, `null`, a string: each 400 with `fields.theme`; GET still has no theme | R2 | new |
| T3 | `api/test/me-export.test.js` | the seeded profile's theme is in `profile.theme` of the export | R2 | existing, extended |
| T4 | `web/src/plugins/__tests__/vuetify.spec.js` | the two AA tests run for every palette × light/dark, after `applyTheme(vuetify.theme, { palette, mode })` | R1 | existing, extended |
| T5 | `web/src/plugins/__tests__/vuetify.spec.js` | `applyTheme` with `{ sage, dark }` gives name `dark` and Sage's dark primary; with `{ palette: "toString", mode: "x" }` gives Teal and `isSystem` | R4 | new |
| T6 | `web/src/stores/__tests__/household.spec.js` | the profile keeps `theme` from the load and from a PATCH answer | R4 | existing, extended |
| T7 | `web/src/__tests__/App.spec.js` | a profile with `{ sage, dark }` loads: the Vuetify instance's theme is `dark` with Sage's primary | R4 | new |
| T8 | `web/src/components/__tests__/AppearanceSettings.spec.js` | a click on Lavender: theme primary changes before the PATCH resolves; PATCH body `{ theme: { palette: "lavender", mode: "system" } }` | R3 | new |
| T9 | `web/src/components/__tests__/AppearanceSettings.spec.js` | a rejected PATCH: the previous palette is pressed and applied again, `appearance-error` shows | R5 | new |

T7 and T8 create the Vuetify instance in the test and pass it as a plugin, so they can read `theme.current`.

Commands: test, lint and build from `AGENTS.md`. R6 without a unit test: after build,
`grep -o '"theme_color":"[^"]*"' web/dist/manifest.webmanifest` prints `"theme_color":"#2A6762"`.
Manual (task-testing): in Settings, each palette in Light and Dark, and System following the device's setting.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| None | the scope defers nothing that needs a stub; the sign-in page and the moment before the profile loads use Teal + System by design | — |

## Size

- Production code: about 260 changed lines in 10 files (theme.js ~60, AppearanceSettings ~110, validation ~25,
  i18n ~30, the rest ~35); new runtime dependencies: none.
- Increment budget: fits (10 files, at the limit).

## Risks

- A new colour misses AA: T4 fails in development; adjust the value, never the test.
- A brief flash of Teal before the profile loads: accepted in the scope (no local copy).
- Mutating `themes.value.*.colors` relies on `themes` being a ref (Vuetify 4.3.6 source above, also documented
  for runtime colour changes); T5 and T7 would catch a change in a Vuetify update.

## Changes since the previous version

—
