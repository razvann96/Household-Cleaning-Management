---
task: chores-fixed-rule-form
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/69
---

# Documentation update: chores-fixed-rule-form

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Room page: rows show a fixed rule's text, the chore dialog's "On fixed days" (weekly, monthly, hint, checks, canonical PATCH, read-only for other shapes); usage step 5; manual check 15 rewritten (seeded fixed rules are now editable, no longer read-only) | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `choreForm.js` row updated (fixed fields, `checkFixed`, canonical diff, `fixedRule` error); new `fixedRule.js` row; `ChoreRow.vue`, `ChoreRepeatFields.vue` and dialog in the components row; decisions D219 (two shapes, hand-written with `Intl`) and D220 (canonical diff) | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | item 70 added as done with PR #69 (stage 10 range 34–70); follow-up `chores-fixed-rule-form` removed, `chores-fixed-rule-more` added | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-rooms-chores-views-3 resolved; no new items (none in `tech-debt.md`, review F1 and F2 accepted as nits, not debt) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | no change: no known issues to record | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/chores-fixed-rule-form/` in the same commit.
