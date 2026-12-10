---
task: web-theme
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: web-theme

One entry per increment, in commit order. The user asked to apply all the critique's suggestions as well; each is recorded where it was applied.

## Increment 1: plan step "1. Palette module"

- Commit: `d8cc22a` feat(web): add the light and dark palette module
- Changes: `web/src/theme.js`: `THEMES` (light, dark) with the plan's nine base colours each; no `on-*` colours, no imports
- Decisions: none
- Tests: none in this step (T1 in increment 2 checks the palette through Vuetify)
- Review focus: the hex values against the plan's table
- Deviation from the plan: none

## Increment 2: plan step "2. Vuetify plugin" (+ T1, T2)

- Commit: `842068b` feat(web): follow the device colour scheme with the custom themes
- Changes: `web/src/plugins/vuetify.js`: `theme: { defaultTheme: "system", themes: THEMES }`, the old inline light theme removed; `web/src/plugins/__tests__/vuetify.spec.js`: new
- Decisions: T1 collects the roles below 4.5:1 and expects an empty list (`expect(low).toEqual([])`), because oxlint's `vitest(valid-expect)` forbids a message argument to `expect`; a failure still names the role. T2 sets and deletes `globalThis.matchMedia` itself instead of `vi.stubGlobal` / `vi.unstubAllGlobals()` (critique suggestion 1), so the `ResizeObserver` and `visualViewport` stubs of `vitest.setup.js` stay
- Tests: T1 (4 tests: light and dark × on-colour contrast for 6 roles + 3 surfaces; each role as text on its 12 % tint over `surface-light`, all ≥ 4.5), T2 (a dark `matchMedia` and a fresh module import give `theme.global.name` `"dark"`)
- Review focus: the WCAG helper (`rgbOf` for 3- and 6-digit hex, `luminance`, `over` for the tint); `vi.resetModules()` in T2 and its `afterEach`
- Deviation from the plan: T1 and T2 written with step 2 (the code they test) rather than in step 9; the commit was amended before any push to fix the two lint errors above

## Increment 3: plan step "3. Manifest"

- Commit: `1c8c3b2` feat(web): take the manifest colours from the theme
- Changes: `web/vite.config.js`: imports `THEMES` from `./src/theme.js`; `theme_color` and `background_color` from `THEMES.light.colors`
- Decisions: none
- Tests: R9 check: after `build`, `web/dist/manifest.webmanifest` has `"theme_color":"#2A6762"` and `"background_color":"#F8FAF9"`
- Review focus: none
- Deviation from the plan: none

## Increment 4: plan step "4. Icons"

- Commit: `8040c82` feat(web): add the chore detail icons
- Changes: `web/src/icons.js`: six named `@mdi/js` imports in alphabetical order; `META_ICONS` (minutes, effort, repeat, once, lastDone, importance, room)
- Decisions: none
- Tests: none (T3 in increment 6 checks the icons render)
- Review focus: none
- Deviation from the plan: none

## Increment 5: plan step "5. Card rows"

- Commit: `d1631f9` feat(web): show chore, plan and history rows as cards
- Changes: `ChoreRow.vue`, `PlanRow.vue`, `HistoryRow.vue`: `<li class="py-2">` → `<v-card tag="li" variant="flat" color="surface-light" rounded="lg" border class="pa-3 mb-2">`, `data-testid="history-row"` kept; `RoomChores.vue`: `ul` with `class="pa-0" style="list-style: none"`
- Decisions: `border` added to every card (critique suggestion 2): the light card is only 1.1:1 against the background, so a thin theme border (Vuetify's `border-color` at 12 % opacity) separates the rows without changing the colours T1 checks; chosen over a deeper `surface-light`, which would lower the tinted-text margins
- Tests: T5: the 275 existing unit tests pass unchanged
- Review focus: the card is not interactive (no `to`, no click), so it adds no focus stop
- Deviation from the plan: `border` on the cards (the plan's fallback in Risks, applied up front)

## Increment 6: plan step "6. Chore meta items and room chip" (+ T3)

- Commit: `2fd71ab` feat(web): show chore details with icons and the room as a chip
- Changes: `web/src/components/ChoreRow.vue`: computed `meta` list; a flex row of `chore-meta` items (16 px `v-icon` + text); the room as a `secondary` `v-chip` inside the `RouterLink` (`chore-room`, `room-link` class, 44 px min height); scoped style; `web/src/components/__tests__/ChoreRow.spec.js`: T3
- Decisions: `mt-1` on the meta row for space below the title line
- Tests: T3 (four `chore-meta` items with texts "5 min", "Effort 1/3", the 30-day repeat, "Never done", each with an `svg` icon whose `.v-icon` has `aria-hidden="true"`); T4 (`ChoresView.spec.js`, existing: room link text "Kitchen", `href="/rooms/k"`, importance) passes
- Review focus: the `meta` filter (repeat item absent when `recurrence` is null; importance only in the overview); no nested interactive control in the room link
- Deviation from the plan: none

## Increment 7: plan step "7. Navigation"

- Commit: `a89a5cd` feat(web): tint the navigation and mark the current page in primary
- Changes: `web/src/components/AppNavigation.vue`: bottom bar `bg-color="surface-light"`, `active-color="primary"` on each button; drawer `color="surface-light"`; `<v-list nav color="primary">`; the bold `aria-current` rule kept
- Decisions: none
- Tests: existing navigation specs pass
- Review focus: none
- Deviation from the plan: none

## Increment 8: plan step "8. Language switcher" and step 9 checks

- Commit: `ce19ec4` feat(web): use theme colours in the language switcher
- Changes: `web/src/components/LanguageSwitcher.vue`: active button `rgb(var(--v-theme-primary))` on `rgb(var(--v-theme-on-primary))`; bold and border kept
- Decisions: R8 has no unit test of its own (critique suggestion 3): jsdom computes no CSS variables, so the switcher is covered by T1 (primary / on-primary ≥ 4.5 in both themes), the hex grep below and the dark-mode check in task-testing
- Tests: `git grep -nE "#[0-9a-fA-F]{3,8}\b" -- "web/src/**/*.vue"` prints nothing
- Review focus: none
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 234 passed, 0 failed; web 276 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | passes; manifest `theme_color` `#2A6762` |
| e2e: `npm --prefix web run test:e2e` | 1 passed |

Size: 10 production files, 151 insertions and 42 deletions; no new dependency.

## Notes for testing

- Switch the scheme with Playwright `emulateMedia({ colorScheme: "dark" })` or the browser's dev tools (Rendering → `prefers-color-scheme`); the app follows it on load and when it changes.
- Pages to check at 360 px and 1280 px in both schemes: All chores (meta items, room chip opens the Room page), a Room page (cards without indent), Today (Done button text on the card), History, the navigation (active item primary and bold) and the language switcher.
- The logo still uses `#0f766e` (out of scope).
