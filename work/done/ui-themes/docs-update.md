---
task: ui-themes
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/54
---

# Documentation update: ui-themes

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | `PATCH /api/me` takes `theme` (shape, 400 `fields.theme`); Settings row: the Appearance section; Theme row: three palettes, the saved choice, Teal + System by default; usage step 8 and manual check 28 extended; two `curl` examples; the stale "no UI for `away`" removed | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `db/users.js` (`pickTheme`), `validation/users.js` (`checkTheme`), `vuetify.js` (`applyTheme`), `theme.js` (`PALETTES`, `THEME_MODES`, `DEFAULT_THEME`), `App.vue`, `SettingsView.vue`, household store, `AppearanceSettings.vue`; User `theme` in the data model; a Theme paragraph in Main flow; D189–D191 added, D174 marked refined by D189 | `plan.md`, `dev-log.md`, `review.md` |
| `docs/ROADMAP.md` | item 54 `ui-themes` added as done with PR 54 (`roadmap_item: new`); `deploy` renumbered 55 and `postponed` (2026-12-11, the user's choice, R7); status legend and stage-10 range updated; follow-up `theme-switcher` removed (absorbed), `no-inline-styles` added | `scope.md` |
| `docs/TECH_DEBT.md` | no change: `tech-debt.md` has no item and review F1 (nit) needs no row | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | no change: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/ui-themes/` in the same commit.
