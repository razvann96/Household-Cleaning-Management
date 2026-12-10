---
task: vacation-mode-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/51
---

# Documentation update: vacation-mode-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Settings row: the Away section (period, status, range picker, Save, Clear, spread hint); Today row: the away state and "I'm back"; the vacation-mode manual check no longer says "no UI yet" | `scope.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | new `awayPeriod.js` row; `main.js`, `plugins/vuetify.js`, stores (`profile.away`), views and components rows; a "Vacation mode in the web app" flow paragraph; decisions D180 (Vuetify locale through vue-i18n, refines D33/D13), D181 (`VDateInput` range), D182 ("I'm back" shortens to yesterday), D183 (UTC day for the form's rules) | `plan.md`, `dev-log.md`, `review.md` |
| `docs/ROADMAP.md` | item 51 `vacation-mode-ui` added as done (`roadmap_item: new`) with PR 51, `deploy` renumbered 52, stage 10 range 34–52; follow-up row `vacation-mode-ui` removed; no new follow-ups | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | no new items; line counts updated in TD-today-room-checkoff-F1, TD-member-settings-ui-F1 and TD-realtime-today-F2 (`TodayView.vue` 238, `SettingsView.vue` 276) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-vacation-mode-ui-1 (stale "Saved." next to a field error), -2 (one-day period only by typing), from the test report; -3 (spread hint until `to + k − 1`, dev log), -4 (status on the UTC day until the zone loads, review F1) | `test-report.md`, `dev-log.md`, `review.md` |

## Proposed standards changes

- None

The task files move to `work/done/vacation-mode-ui/` in the same commit.
