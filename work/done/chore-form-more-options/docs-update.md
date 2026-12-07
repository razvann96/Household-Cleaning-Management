---
task: chore-form-more-options
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/28
---

# Documentation update: chore-form-more-options

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Room page feature: the "More options" section (fields, defaults, nine-field POST, empty due day on edit, rescheduling, errors); manual check 15 expects the nine-field POST; new manual check 16 for the section | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `choreForm.js` row extended; new rows `days.js`, `applianceLabel.js`; components row: `ChoreRepeatFields`, `ChoreMoreOptions`, dialog changes; `RoomView` uses the shared label; decisions D98 (collapsible section, toggles, three notify levels), D99 (native date field, empty on edit), D100 (`days.js` mirrors `api/src/dates.js`) | `scope.md`, `plan.md`, `review.md` |
| `docs/ROADMAP.md` | item 28 done with PR #28; follow-up `chore-form-action` added | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | unchanged: no placeholder, no finding accepted as debt; `TD-appliance-delete-ui-F1` was already resolved (RoomView now 188 lines) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | `KI-chore-form-more-options-1`: Importance toggle wraps "Mare" at 360 px in Romanian | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/chore-form-more-options/` in the same commit.
