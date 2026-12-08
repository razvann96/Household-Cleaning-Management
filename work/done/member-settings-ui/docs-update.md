---
task: member-settings-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/32
---

# Documentation update: member-settings-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Profile row: `PUT /api/me { locale? }` on create, `PATCH /api/me` any subset of `timeBudget`, `locale`, `digestTime`; Settings row: the preferences form; language switcher row: saved to the profile, applied at sign-in; manual check 20; API curls for `locale`, `digestTime` and PUT's `locale` | `scope.md`, `plan.md`, `pr.md` |
| `docs/ARCHITECTURE.md` | `me.js`, `db/users.js`, `validation/users.js`, `auth.js`, `App.vue`, `SettingsView.vue`, household store, `LanguageSwitcher.vue`, `vitest.config.js` updated; new `memberPreferences.js` row; User entity (`locale`, `digestTime`); "Profile language" flow; D109–D112; D17 marked replaced when signed in, D43 extended | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | Item 32 done with PR 32; follow-up `member-preferences-form` | `scope.md`, `review.md` (F1) |
| `docs/TECH_DEBT.md` | TD-web-layout-shell-2 resolved; TD-member-settings-ui-F1 added (review F1, accepted as debt) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | No change: the test report records no known issues | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/member-settings-ui/` in the same commit.
