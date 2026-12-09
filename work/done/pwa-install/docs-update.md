---
task: pwa-install
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/40
---

# Documentation update: pwa-install

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: the installable app (manifest, app-shell worker, install card on Onboarding and in Settings, update snackbar); manual check 25 (build, preview, worker, install card, iOS steps, update offer) | `scope.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `vite.config.js` (PWA plugin, `preview` proxy, test mock), `App.vue`, views, `stores/install.js`, `InstallCard.vue`, `UpdateSnackbar.vue`; decisions D140–D143 | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | Item 40 done with PR 40; follow-up `pwa-standalone-sign-in`; `SettingsView.vue` size in `member-preferences-form` | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-pwa-install-F1 (`/__/` denylist), TD-pwa-install-F2 (snackbar cannot be dismissed); TD-member-settings-ui-F1 now 259 lines | `review.md`, `tech-debt.md` |
| `docs/KNOWN_ISSUES.md` | KI-pwa-install-1 (iOS home-screen sign-in), KI-pwa-install-2 (flaky API suite), KI-pwa-install-3 (review F1, F2 as user-visible limits) | `scope.md`, `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/pwa-install/` in the same commit.
