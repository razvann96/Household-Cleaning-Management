---
task: ui-themes
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: ui-themes

One entry per increment, in commit order. The user asked to apply the critique's suggestions too ("+ suggestions"); each one is noted where it landed.

## Increment 1: plan step "1. API validation and storage"

- Commit: `4a23fcf` feat(ui-themes): store the member's theme in the profile
- Changes: `api/src/validation/users.js`: `PALETTES`, `MODES`, `checkTheme`, `theme` in `parsePatchMeBody` and in the empty-body message; `api/src/db/users.js`: `pickTheme` and `theme` in `toProfile`, comment updated
- Decisions: critique suggestion 4 applied: `checkTheme` also checks `Object.hasOwn` for `palette` and `mode`, as `checkAway` and `checkQuietHours`
- Tests: T1 (`me.test.js`): PATCH a valid theme plus an unknown field → 200, PATCH answer and GET hold only `{ palette, mode }`; T2: unknown palette, unknown mode, extra key, missing key, `null`, a string → each 400 with `fields.theme`, the stored document unchanged, GET has no theme; T3 (`me-export.test.js`): the seeded theme is in `profile.theme`
- Review focus: `null` is an error (theme not clearable, not in `CLEARABLE`); the stored value is the rebuilt object (SEC-9)
- Deviation from the plan: T2 also covers a missing key (cheap, same loop); new test user `me-decorator` (TEST-4)

## Increment 2: plan steps "2. Palettes" and "3. applyTheme"

- Commit: `8e657fc` feat(ui-themes): add the sage and lavender palettes and applyTheme
- Changes: `web/src/theme.js`: shared `STATUS`, `palette()` helper, `PALETTES` (teal, sage, lavender), `THEME_MODES`, `DEFAULT_THEME`, `THEMES = PALETTES.teal`; `web/src/plugins/vuetify.js`: `applyTheme(theme, choice)`, the theme-switcher comment replaced
- Decisions: none beyond the plan
- Tests: T4: both AA tests now run for each of the 6 palette × mode pairs, after `applyTheme`; T5: `{ sage, dark }` gives `dark` with Sage's primary; `{ palette: "toString", mode: "x" }` gives Teal, `isSystem` true
- Review focus: `Object.assign` into `themes.value.*.colors` (never replacing the object, so Vuetify's variables stay); `Object.hasOwn` guard against prototype keys
- Deviation from the plan: steps 2 and 3 share one commit: T4 needs `applyTheme` to check the new palettes, and the tests must pass after each commit (GIT-3); impact: one increment for two steps. Lavender light `surface-light` is `#EFECF7`, not `#EDE9F6`: T4 found warning on its tint at 4.497:1; the new value gives 4.60:1 (the plan: adjust the value, never the test)

## Increment 3: plan step "4. Profile in the web store and at load"

- Commit: `a91ca71` feat(ui-themes): apply the profile's theme when it loads
- Changes: `web/src/stores/household.js`: `theme` kept by `pickPreferences`, comment updated; `web/src/App.vue`: `useTheme()` as `vuetifyTheme`, `applyTheme` on `"loaded"` (default when the profile has none) and `applyTheme(DEFAULT_THEME)` after `forget()` on sign-out
- Decisions: the Vuetify instance is named `vuetifyTheme` (critique suggestion 1)
- Tests: T6 (`household.spec.js`): the profile keeps `theme` from the load and from a PATCH answer; T7 (`App.spec.js`): a profile with `{ sage, dark }` loaded by the guard makes the instance `dark` with Sage's primary
- Review focus: `mountApp` in `App.spec.js` takes an optional `vuetify`; the default is created after `innerWidth` is set (created earlier, the phone-width test failed)
- Deviation from the plan: none

## Increment 4: plan steps "5. AppearanceSettings.vue" and "6. Texts"

- Commit: `6a9744b` feat(ui-themes): add the Appearance section to Settings
- Changes: `web/src/components/AppearanceSettings.vue`: new, heading, two labelled `v-btn-toggle` groups, `choose()` with immediate apply, save and revert, error alert; `web/src/views/SettingsView.vue`: the `appearance` section after the preferences, only when loaded; `web/src/i18n/locales/pages/{ro,en}.json`: `pages.settings.appearance.*`
- Decisions: critique suggestions 1–3 applied: `vuetifyTheme` name, PATCH body `{ theme: { ...selected.value } }`, `previous` is a copy and `selected` always gets a new object (JS-8), `:aria-pressed` on every button (as `LanguageSwitcher.vue`); the toggles get `:model-value` from `selected` and change it only through `choose`, so a revert also resets Vuetify's pressed style (checked by T8 and T9 after increment 5)
- Tests: T8: a click on Lavender applies its primary before the PATCH resolves; PATCH body `{ theme: { palette: "lavender", mode: "system" } }`; Lavender pressed after the answer; T9: a rejected PATCH brings Teal back (colour and `aria-pressed`) and shows `appearance-error` with the save-error text
- Review focus: the `pending` guard and `:disabled` on both toggles; `reason` cleared on the next pick; `selected` read once at mount (the section mounts only when loaded)
- Deviation from the plan: steps 5 and 6 share one commit: the component renders the texts, so neither works alone; impact: one increment for two steps

## Increment 5: T8 and T9 check the toggles' pressed style

- Commit: `7cc78ba` test(ui-themes): check the toggles' pressed style after a save and a failed save
- Changes: `web/src/components/__tests__/AppearanceSettings.spec.js`: an `active` helper reads Vuetify's `v-btn--active` class
- Decisions: `aria-pressed` comes from `selected`, so T9 alone did not prove that Vuetify's own pressed style follows a revert; it does, with no change to the component
- Tests: T8: Lavender has `v-btn--active` after the answer; T9: Teal has it and Sage does not after the failed save
- Review focus: none
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 237 passed, 0 failed; web 340 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built; `theme_color` is `"#2A6762"` (R6) |

Size: 10 production files (at the limit), 277 lines added and 28 removed, about 305 changed lines (`git diff --shortstat main` without tests): slightly over the plan's ~260 and the ~300 budget, mostly the `theme.js` rewrite into three palettes (91 lines); no new dependency.

## Notes for testing

- Start the emulators, the API and the web app (`README.md`); sign in, open Settings: Appearance is after the preferences.
- Each palette in Light and Dark; System follows the device's colour scheme (change it in the OS or the browser's dev tools, rendering → prefers-color-scheme).
- The choice survives a reload and a sign-in on another browser; sign-out shows Teal + System on the sign-in page.
- A failed save (stop the API, then pick): the previous choice comes back with an error.
- Before the profile loads, Teal + System shows briefly (accepted in the scope).
