---
task: web-i18n
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/3
---

# Documentation update: web-i18n

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | features: language switcher row (saved choice, `<html lang>`, Romanian default, blocked storage); the home page row no longer says the switcher is missing; web manual checks 4–6 (switch and reload, unsupported saved value, layout and keyboard) | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | web modules: `App.vue` header row, `i18n/` row (saved choice, `setLocale`, per-feature files), new `components/` row; `main.js` row no longer describes `App.vue`; D16 per-feature files with `import.meta.glob`, D17 `localStorage` choice without browser detection, D18 button group | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | item 3 done with the PR; item 7 moves the switcher into the navigation; item 21 saves the language in the profile | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | none: no placeholders, no findings accepted as debt | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-web-i18n-1 (dev server blank with blocked storage, `@vue/devtools-kit`), open; KI-web-foundation-1 description updated (an unknown path now shows the header) | `test-report.md` (E10, E12) |

## Proposed standards changes

- None

The task files move to `work/done/web-i18n/` in the same commit.
