---
task: web-layout-shell
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/7
---

# Documentation update: web-layout-shell

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: Settings system status replaces the home page, app shell, not-found page, base components, language switcher now in the navigation; manual checks 2 and 6 rewritten for the new pages, checks 7 and 8 added (shell layouts, not-found); the stale "home page" sentence in Run fixed | `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Web modules updated (Vuetify plugin and test setup, shell, routes, views, components); decisions D31 (Vuetify 4, 960 px breakpoint), D32 (inline-SVG icons), D33 (one navigation in the DOM, text through vue-i18n) | `scope.md`, `plan.md`, `review.md` |
| `docs/ROADMAP.md` | Item 7 marked done with pull request 7; follow-up `web-theme` added | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-web-layout-shell-1 and TD-web-layout-shell-2 added; F1 of the review was a nit, not recorded | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-web-foundation-1 closed (R6); KI-web-layout-shell-1 added (Vite 504 on a cold cache); the stale README checks reported by the test report are fixed in `README.md` instead | `test-report.md`, `review.md` |

## Proposed standards changes

- None

The task files move to `work/done/<slug>/` in the same commit.
