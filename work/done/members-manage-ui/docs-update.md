---
task: members-manage-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/58
---

# Documentation update: members-manage-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: the Settings row describes the Members section (list, chips, Make owner, Remove, Leave, heir text, sole-member note, errors, TD-members-manage-ui-1); the `DELETE .../members/:memberId` row points to it instead of "No web UI yet". Usage step 3 mentions Settings → Members | `pr.md`, `plan.md` (Interfaces), `test-report.md` |
| `docs/ARCHITECTURE.md` | Views (`SettingsView` members section), stores (`household.dropHousehold`, new `members.js`), components (`MembersSettings.vue`, `MemberActionDialog.vue`), new row `web/src/householdExit.js`; the members flow paragraph extended to the web app; decisions D201 (heir named only with one other member) and D202 (one dialog, `exitHousehold` without touching the store state) | `plan.md`, `dev-log.md`, `scope.md` (Options) |
| `docs/ROADMAP.md` | Item 59 `members-manage-ui` added as done with PR 58, stage 10 range 34–59; its follow-up row replaced by `removed-member-redirect` (scope R8) | `scope.md`, `plan.md` (Placeholders), `pr.md` |
| `docs/TECH_DEBT.md` | TD-members-manage-ui-1 (no removal detection), -F1 (Romanian wording assumes a male member), -F2 (no failed-Leave test) added | `tech-debt.md`, `review.md` (F1, F2) |
| `docs/KNOWN_ISSUES.md` | KI-members-manage-ui-1 (Romanian wording), -2 (failed Leave untested) added | `test-report.md` (Known issues to record) |

## Proposed standards changes

- None

The task files move to `work/done/members-manage-ui/` in the same commit.
