---
task: chores-fixed-rule-more
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: chores-fixed-rule-more, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 map to Steps 1–7 and T1–T8; R6 also keeps the locked-rule UI test (`FR,1FR`) |
| One logical increment; existing behavior keeps working | pass | Weekly and monthly-day rules build the same canonical text; `fixedSelect` (`RoomView.spec.js:316`) uses `findComponent(VSelect)`, which reaches the nested component, and the month-day select stays first in kind `day` |
| Within the increment budget (files, lines, dependencies) | pass | Own count ~315–350 lines (`fixedRule.js` ~90, `choreForm.js` ~40, new component ~100–110, `ChoreRepeatFields.vue` ~40, dialog ~4, locales ~45); over ~300, recorded as accepted by the user on 2026-12-14 (round 1, C1 allowed this). 7 files (the two locales are two files), no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | The three spec files exist; T1 names the `toEqual` results that change (`fixedRule.spec.js:7–21`); commands and the 360 px manual check given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 178 lines; snippets for parse, build and defaults only |
| Follows `docs/standards/` (rule IDs) | pass | JS-4 (`parseMonthly`, `checkMonthly`, `monthlyText`), JS-8, VUE-1 (dialog 194 → 198, `ChoreRepeatFields.vue` 140 → ~130), VUE-6 (44 px toggle), VUE-7 (only shown fields checked) |
| Consistent with `docs/ARCHITECTURE.md` | pass | Extends D219; D220 canonical diff gives R5 unchanged (`choreChanges` → `recurrenceOf(toForm(chore))`); the D219 change is left to task-doc-updates |
| No over-engineering | pass | Only the two monthly shapes; field renames and the whole-block move dropped |
| Placeholders recorded, with what removes them | pass | None; yearly stays read-only (R6) until `chores-fixed-rule-yearly` |
| Snippets correct and secure | pass | Traced `parseMonthly`: `2TU`, `-1FR` accepted; `FR`, `5FR`, `FR,1FR`, `2TU` + `BYMONTHDAY`, empty refused. `defaultFixed` (`node -e`): 2026-12-14 → 2/MO, 2026-12-07 → 1/MO, 2026-12-29 → -1, none → 1/MO. Two-form plurals keep vue-i18n's default rule in Romanian (`i18n/index.js`, `ROMANIAN_FORMS` has only 3 and 4), as `fixedWeekly` does; `marți` from `Intl` matches R7 |
| Risks identified | pass | Day 29–31 with an interval, `fixedSelect` order, prop drilling, D219 |

## Required changes

None.

## Suggestions

- Files: the plan says 6 files, but row 6 holds two (`en.json`, `ro.json`): 7 files, still within 10. Count 7 in the review.
- `fixedRuleText`: check kind `weekday` before `monthDay === -1` (as Step 3 lists), since an nth-weekday result has no `monthDay`.
- The models `weekday` (monthly) and `weekdays` (weekly) differ by one letter through two components; a header comment line in `ChoreMonthlyFields.vue` naming `weekday` as the nth-weekday day helps the reader.
- Update the `ChoreRepeatFields.vue` header comment to name the nested Monthly fields.

## Decision

approved: development can start.
