---
task: member-preferences-form
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/78
---

# Documentation update: member-preferences-form

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | none: no visible, interface, configuration or command change | `scope.md` |
| `docs/ARCHITECTURE.md` | `SettingsView.vue` now mounts `MemberPreferencesForm` (104 lines); the form's details move to the new `MemberPreferencesForm.vue` entry under components; decision D231 | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | item 79 `member-preferences-form` added as done with PR #78 (`roadmap_item: new`); its follow-up row removed; stage 10 now items 34–79 | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-member-settings-ui-F1 resolved; no new items | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-member-preferences-form-1: `seed-demo.test.js` hung once again | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/member-preferences-form/` in the same commit.
