---
task: ui-themes
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: ui-themes, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Step 2 + T4; R2 Step 1 + T1–T3; R3 Steps 3, 5, 6 + T8; R4 Steps 3, 4 + T5–T7; R5 Step 5 + T9; R6 `THEMES = PALETTES.teal` + manifest grep; R7 belongs to task-doc-updates (scope) |
| One logical increment; existing behavior keeps working | pass | default Teal + System equals today; `vite.config.js` still reads `THEMES.light.colors` (lines 36–37) |
| Within the increment budget (files, lines, dependencies) | pass | 10 files (at the limit), my estimate 230–280 lines, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | 9 tests, at most 3 per requirement (TEST-3); all spec files named exist except the new `AppearanceSettings.spec.js` |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~190 lines; snippets only for validation, palette shape and `applyTheme` |
| Follows `docs/standards/` (rule IDs) | pass | SEC-9 rebuilt object, API-5/API-9 explicit pick, VUE-5 texts, VUE-6 44 px, JS-9 `?.` |
| Consistent with `docs/ARCHITECTURE.md` | pass | D109 click-handler save, D84 `state` untouched by a PATCH, D173 one colour source, D174 `defaultTheme: "system"` kept |
| No over-engineering | pass | reuses Vuetify's two themes and its own system listener instead of six themes plus a media listener |
| Placeholders recorded, with what removes them | pass | none needed; the pre-profile Teal + System is a scope decision |
| Snippets correct and secure | pass | verified in Vuetify 4.3.6: `parseThemeOptions` → `mergeDeep` copies each theme's `colors`, so `Object.assign` on `themes.value.*.colors` never mutates `theme.js`; `themes` is a deep `ref` read by `computedThemes`, so on-colours recompute; `change("system")` is accepted; `useTheme()` returns the same instance with `themes` and `change` |
| Risks identified | pass | AA misses, flash of Teal, reliance on `themes` being a ref |

## Required changes

None.

## Suggestions

- Step 5: in `AppearanceSettings.vue`, `theme` is the natural name for `useTheme()`; the PATCH body must be `{ theme: { ...selected.value } }`, not the shorthand `{ theme }`, and `applyTheme` takes `selected.value`, not the ref. T8 catches the first; name the Vuetify instance `vuetifyTheme` to avoid both.
- Step 5: keep `previous` as a copy (`{ ...selected.value }`) and assign a new object to `selected` (JS-8), so the revert restores the real previous choice.
- Step 5: `v-btn` in a `v-btn-toggle` sets no `aria-pressed` (checked in `VBtn.js`), so a screen reader cannot tell the chosen palette or mode; add `:aria-pressed` per button as `LanguageSwitcher.vue` does. The other toggles in the app share this gap; a follow-up could fix them together.
- Step 1: `checkTheme` could use `Object.hasOwn(input, "palette")` and `"mode"` like `checkAway` and `checkQuietHours`, for consistency; the current `includes` check is already safe.

## Decision

Approved: development can start.
