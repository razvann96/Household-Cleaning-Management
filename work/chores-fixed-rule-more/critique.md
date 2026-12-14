---
task: chores-fixed-rule-more
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: chores-fixed-rule-more, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R10 map to Steps 1–7 and T1–T9; R8 keeps the locked-rule UI test |
| One logical increment; existing behavior keeps working | pass | Weekly and monthly-day rules keep their canonical text; the broken `fixedSelect` tests are named in Risks |
| Within the increment budget (files, lines, dependencies) | fail | 7 files, no dependency, but about 420–600 changed lines; see C1 |
| Testable: essential tests mapped to requirements, commands given | pass | The four spec files and `fixedSelect` (`RoomView.spec.js:316`) exist; `choreForm.spec.js` has no `toEqual` on `toForm` output that the new fields would break |
| Concise: under about 200 lines, snippets only for critical parts | pass | 189 lines; snippets only for the parser, defaults and the R6 watch |
| Follows `docs/standards/` (rule IDs) | pass | JS-4 (parse split by `FREQ`), JS-8, VUE-1 (new component; dialog ~204, fallback given), VUE-6, VUE-7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | Extends D219; D220 canonical diff reused; the dialog already calls `toForm(props.chore, today.value)` (`ChoreFormDialog.vue:56`) |
| No over-engineering | pass | Only the shapes in scope; `Intl` for month names, no dependency |
| Placeholders recorded, with what removes them | pass | None; 29 February stays under TD-completions-api-1 |
| Snippets correct and secure | pass | Traced: `parseMonthly` refuses `FR`, `5FR`, `FR,1FR`, both parts; `parseYearly` refuses 2/29, 4/31, `-1`; `defaultFixed` gives 2nd Monday for 2026-12-14, last for day 29, Monday/day 1 without today. The API `parseRule` accepts all four sent shapes (checked with `node -e`) |
| Risks identified | pass | One missing, see suggestions |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Size | The estimate (~290) undercounts. The project counts changed lines as git insertions plus deletions (`work/done/chores-fixed-rule-form/review.md`: 378 for an estimate of 230–260, the overrun accepted by the user). Own count: `fixedRule.js` ~180–200 (almost every function of the 121-line file is rewritten, plus three parse helpers, `monthNames`, `monthlyText`, constants), `choreForm.js` ~60–70 (`toForm`, three check functions, `recurrenceOf`, `ERROR`, imports), `ChoreFixedFields.vue` ~100 new, dialog ~15, locales ~50 → ~420 without the moved block, ~600 with its 90 lines added and 90 deleted. Over the ~300 budget (`AGENTS.md`, Increment budget). | Re-estimate with the insertions + deletions convention, then either split or ask the user. Clean seam: this task keeps the extraction of `ChoreFixedFields.vue` and the monthly changes (R1–R3, R5 monthly part, R7–R10 for monthly); a follow-up task takes Yearly (R4, R6, yearly part of R5, R9, T8, T9). A scope change goes through the user (task-scoping updates `scope.md`). If the user accepts the overrun instead, record that in the plan with the date, as `chores-fixed-rule-form` did. |

## Suggestions

- Risks: monthly `INTERVAL` with day 29–31 can give a rule with no day in 730 days (for example every 12 months on day 31 from a 30-day month); the API answers 400 and R10 shows `fixedRule`. Name it so testing does not take it for a bug.
- Size: state how the moved block is counted, so the review can measure it with `git diff --stat`.
- T6 and T9 both check "reordered yearly → no `recurrence`"; T9 alone (through the UI) is enough, or keep T6 and drop that part of T9.
- R6 watch: `Math.min(null, n)` is 0; harmless while the selects are not clearable.
- The Romanian label "În a N-a zi a săptămânii" reads awkwardly; "În aceeași zi a săptămânii" or "Într-o zi a săptămânii" may be clearer (reword allowed by Step 7).

## Decision

changes-requested: run task-planning again (C1, after the user decides between a split and an accepted overrun).
