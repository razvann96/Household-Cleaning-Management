---
task: member-settings-ui
artifact: review
round: 2
plan_version: 2
reviewed_commit: 7a5afc2
verdict: approved
---

# Code review: member-settings-ui, round 2

## Reviewed

- `git diff main...7a5afc2`: 27 files, +1627 / -44 lines; new since round 1: `539691f` (2 lines in `SettingsView.vue`) and task files
- build: built (the existing chunk-size warning only); test: web 188 passed, 0 failed (25 files); API not rerun, unchanged since round 1 (147 passed); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1–8 | `7441bf7` … `15fcbe2` | 1–10 | reviewed in round 1; unchanged |
| 9 | `539691f` | test report X1 | conforms for the minutes fields: `comfortable` sets `--v-input-control-height` to 48px (`VInput.css:19-20`); see F4 for the switches |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/views/SettingsView.vue` | Page past the ~200-line limit (round 1) | VUE-1 | Accepted as debt in round 1: extract `MemberPreferencesForm.vue` in a later task |
| F2 | nit | `api/src/db/users.js:6-7` | Comment wording (round 1) | — | Fix when the file is next touched |
| F3 | nit | `web/src/views/SettingsView.vue` (`toggle`) | A day's minutes error stays on the disabled field after switch-off (round 1) | — | Optional |
| F4 | minor | `web/src/views/SettingsView.vue:146` | `comfortable` makes the `.v-switch` box 48px (`.v-switch .v-selection-control { min-height: var(--v-input-control-height) }`), but the box itself is not the tap target. The tappable parts are the native input, a 33px circle at any density (`VSwitch.css:224`, thumb 20px × 1.67), the track (14px) and the "Available" label. The target reaches 44px only if the label stretches to the 48px row (`.v-label { height: 100% }` under a parent with only `min-height`), which only a browser can confirm | VUE-6 | task-testing: at 360px, measure the switch's tappable area (`.v-label` height, or `elementFromPoint` 4px inside the top and bottom of the row), not the `.v-switch` box. If it is under 44px, fail X1 again; the fix is then a `min-height: 44px` on the switch's label or input in the scoped CSS |

No blocker or major finding. The fix adds no logic, debug output or dead code.

## Previous findings

| ID | Status |
| --- | --- |
| F1 | open, accepted as debt (round 1) |
| F2 | open nit, file not touched |
| F3 | open nit, optional |

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none introduced)
- Accepted as debt in this review: none new (F1 from round 1 stays)

## Decision

Approved: continue with task-testing, which checks F4 when it re-measures X1. task-doc-updates records F1 in `docs/TECH_DEBT.md`.
