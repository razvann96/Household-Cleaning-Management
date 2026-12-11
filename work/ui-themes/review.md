---
task: ui-themes
artifact: review
round: 1
plan_version: 1
reviewed_commit: cf5fa6f    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: ui-themes, round 1

## Reviewed

- `git diff main...cf5fa6f`: 16 code files (10 production), +468 / -34 lines in code and tests; production +277 / -28
- build: built, `theme_color` is `"#2A6762"` (R6); test: API 237 passed, web 340 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `4a23fcf` | 1. API validation and storage | conforms; `Object.hasOwn` checks (critique suggestion 4) and the missing-key case in T2 are justified additions |
| 2 | `8e657fc` | 2. Palettes, 3. `applyTheme` | conforms; steps joined so T4 can test the new palettes (GIT-3); Lavender light `surface-light` adjusted after T4, as the plan allows |
| 3 | `a91ca71` | 4. Profile in the web store and at load | conforms; `mountApp` takes an optional Vuetify instance |
| 4 | `6a9744b` | 5. `AppearanceSettings.vue`, 6. Texts | conforms; steps joined (the component renders the texts); critique suggestions 1–3 applied |
| 5 | `7cc78ba` | T8/T9 strengthened | conforms; checks Vuetify's pressed class follows a revert |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | production diff | About 305 changed production lines, slightly over the plan's ~260 and the ~300 budget; mostly the `theme.js` reshaping into three palettes, which is data | AGENTS.md increment budget | none; accepted, recorded in `dev-log.md` |

Checked without findings:

- `applyTheme` relies on Vuetify 4.3.6 internals as the plan states: `themes` is a ref, `computedThemes` recomputes the on-* colours from `colors` (no stale on-colours), and `provideTheme` spreads the global instance, so `useTheme()` under `v-app` still has `themes` and `change`.
- `checkTheme` rebuilds the object (SEC-9), rejects `null`, arrays, extra and missing keys; `toProfile` picks explicitly (API-9); the export gets the theme through `toProfile`.
- `AppearanceSettings`: save in the click handler (D109); `pending` disables both toggles, so no overlapping saves; a failure restores `selected` and the applied colours; text through vue-i18n (VUE-5); 44 px targets (VUE-6); state shown by pressed style and name, not colour (D172).
- `App.vue`: the theme is applied on `"loaded"` and reset after `forget()` on sign-out; a save never changes `state`, so a pick is never overwritten.
- No debug output, dead code or unused files.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none introduced)
- Accepted as debt in this review: F1 (nit, no row needed)

## Decision

Approved: continue with task-testing.
