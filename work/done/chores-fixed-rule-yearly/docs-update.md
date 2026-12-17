---
task: chores-fixed-rule-yearly
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/71
---

# Documentation update: chores-fixed-rule-yearly

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Room page: yearly row text example, Yearly fields (month, day up to the month's length, every 1 or 2 years, today's defaults), the yearly checks, edit of yearly rules, read-only shapes updated, task slug added; usage step 5; manual check 15 extended with a 15-March-every-2-years chore | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `choreForm.js` row (yearly fields, `yearInterval`, `checkYearly`), `fixedRule.js` row (yearly parse result, `MAX_YEAR_INTERVAL`, `daysInMonth`, `monthNames`, build order, defaults, text), `ChoreYearlyFields.vue` in the components row; decision D222 (extends D219, D221) | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | item 72 added as done with PR #71 (stage 10 range 34–72); follow-up `chores-fixed-rule-yearly` removed, `chores-fixed-rule-yearly-weekday` added | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | no change: no items in `tech-debt.md`; review F1 is a nit, not debt | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | no change: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/chores-fixed-rule-yearly/` in the same commit.
