---
task: chore-form-more-options
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: chore-form-more-options, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 map to steps 3–6 and T1–T10; R1 keyboard and R2 44 px checked manually |
| One logical increment; existing behavior keeps working | pass | existing tests build forms with `toForm(null)`, so the unconditional effort/importance/notify checks get defaults; the five-field POST test changes with R7, as stated |
| Within the increment budget (files, lines, dependencies) | pass | own estimate ~240 production lines in 8 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T10 one or two per requirement; unit, lint, build and manual checks listed |
| Concise: under about 200 lines, snippets only for critical parts | pass | 161 lines; snippets only for the checks and the diff |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (new section component), VUE-5 (both locales), VUE-6 (44 px, flex-wrap), VUE-7 (checks like `api/src/validation/chores.js`) |
| Consistent with `docs/ARCHITECTURE.md` | pass | day keys in the household zone (D29, DATA-9); D67, D68, D71 as in the API; no store or API change |
| No over-engineering | pass | `days.js` and `applianceLabel.js` each serve a requirement (R5, R4) |
| Placeholders recorded, with what removes them | pass | none; `action` is a scope follow-up |
| Snippets correct and secure | pass | checks match the API's limits; `choreChanges` diffs against `toForm(chore)`, so chores without the fields give no change; see the dueOn note below |
| Risks identified | pass | browser date input, lazy panel, duplicated helpers, stale appliance |

Verified in code: `RoomView.vue:59` `applianceLabel` (used at three sites); `ChoreFormDialog.vue` 183 lines with the `modelValue` watch; `checkForm(form, members)`; `api/src/dates.js` `addDays` and `api/src/validation/chores.js` `isDay`/limits; `chores.timezone` in the store; `ApplianceDeleteDialog` counts by `chore.appliance?.type` from the store; the RoomView fixture `ROOM` has fridge and "Old oven"; the add test reads the dialog's first `VSelect`.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| – | – | none | – |

## Suggestions

- Step 3: the dueOn snippet does not show the "behind `today`" guard the note asks for; without it `form.dueOn >= undefined` is false and any picked day fails. Write the condition as `today && form.dueOn && …`, or make the context argument required (the dialog is the only caller) and drop the optional default.
- Step 5: the dialog destructures only `t` from `useI18n()`; `applianceItems` also needs `te`.
- Step 5: the dialog lands near 208 lines; keep the new code to the bindings and `openOnError` so VUE-1's ~200 stays plausible.
- T8: the appliance delete count reads the store's copy, so the mocked POST answer must carry `appliance: { type: "oven", name: "Old oven" }`, else the count checks nothing.
- R8's "the row shows the answered due badge" relies on the existing `place` in the store; one assertion in T7 or T10 (a successful PATCH with a picked day) would cover it cheaply.

## Decision

Approved: development can start.
