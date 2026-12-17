---
task: chores-fixed-rule-yearly
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: chores-fixed-rule-yearly, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 step 6 / T6; R2 steps 2, 6 / T1, T6; R3 step 5 / T4, T7; R4 watch / T7; R5 `defaultFixed` / T4, T6; R6 canonical build / T1, T8; R7 `parseYearly` / T2; R8 `yearlyText` / T3; R9 `apiFieldErrors` unchanged / T9 |
| One logical increment; existing behavior keeps working | pass | Weekly and monthly branches gain `BYMONTH === undefined`, so rules they accepted before still parse (`BYMONTH` was in `rest` and refused anyway) |
| Within the increment budget (files, lines, dependencies) | pass | Own estimate: ~180–200 production lines in 7 files (locales counted), no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T9 map to R1–R9; `selectById` and `fixToday` exist in `RoomView.spec.js` |
| Concise: under about 200 lines, snippets only for critical parts | pass | Snippets only for `parseYearly`, `yearlyText`, `checkYearly` |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (new component keeps `ChoreRepeatFields.vue` ~150), VUE-6 (`min-height="44"`, `v-select`), VUE-7 (only shown mode checked), JS-8 (pure helpers) |
| Consistent with `docs/ARCHITECTURE.md` | pass | Extends D219/D221 in the same hand-written `fixedRule.js`; D221 named yearly as this split |
| No over-engineering | pass | One shape, interval 1–2 only; no new option or layer |
| Placeholders recorded, with what removes them | pass | None needed |
| Snippets correct and secure | pass | `MONTH` / `POSITIVE_DAY` refuse lists and -1; `daysInMonth` with 2023 gives Feb 28; `checkYearly` with a bad month gives `daysInMonth(NaN)` → day refused; `Intl` outputs match the plan's claims |
| Risks identified | pass | English "March 15" order, dialog at 201 lines, watch on reopen, D219 update |

## Required changes

None.

## Suggestions

- T4: the existing `defaultFixed` tests use `toMatchObject`, not `toEqual`, so they need no new fields; just add the two yearly cases.
- R4 watch: setting `yearDay.value` to the same value still emits `update:yearDay`; `if (day > max)` before the assignment avoids the no-op emit.
- The weekly branch of `buildRule` stays the fallback; keep the `yearly` check before `monthly` as planned so an unknown mode never reaches it.

## Decision

Approved: development can start.
