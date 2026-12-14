---
task: chores-fixed-rule-more
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/70
---

# Documentation update: chores-fixed-rule-more

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Room page: nth-weekday row text example, Monthly "On day N" / "On the nth weekday" with every 1–12 months and today's defaults, the months check, read-only shapes updated; usage step 5; manual check 15 extended with a last-Friday-every-3-months chore | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `choreForm.js` row (monthly fields, `checkMonthly`), `fixedRule.js` row (per-shape parse results, nth weekday, month interval, `ORDINALS`, `ordinalKey`, defaults), `ChoreMonthlyFields.vue` in the components row; decision D221 (extends D219) | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | item 71 added as done with PR #70 (stage 10 range 34–71); follow-up `chores-fixed-rule-more` removed, `chores-fixed-rule-yearly` added | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | no change: no items in `tech-debt.md`; review F1 is a nit, not debt | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | no change: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/chores-fixed-rule-more/` in the same commit.
