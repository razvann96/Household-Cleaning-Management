---
task: validation-on-blur-chore
artifact: critique
round: 1
plan_version: 1
verdict: approved
---

# Plan critique: validation-on-blur-chore, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1-R4 by T1-T3, R5 by existing Save tests (T4), R6 by T2 and the "no watcher" rule |
| One logical increment; existing behavior keeps working | pass | Save and `checkForm` untouched; `checkField` already exists (`ChoreFormDialog.vue:79`) |
| Within the increment budget (files, lines, dependencies) | pass | 3 production files, about 8 lines, no dependency; my estimate agrees |
| Testable: essential tests mapped to requirements, commands given | pass | three new tests, test and lint commands given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 82 lines |
| Follows `docs/standards/` (rule IDs) | pass | VUE-5 (no new text), VUE-7 (same messages as Save) |
| Consistent with `docs/ARCHITECTURE.md` | pass | web-only wiring, D238 pattern reused |
| No over-engineering | pass | a payload-free `check` event; no new abstraction |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | verified in code: `ChoreRepeatFields` has `defineProps` and no `emit`; `ChoreMoreOptions` has `defineEmits` absent and no `emit` name clash; `chore-days` (line 67) and `chore-due` (line 163) are plain `v-text-field`s; `checkForm` gives the `everyDays` (elastic only) and `dueOn` (empty is valid) behavior the plan relies on |
| Risks identified | pass | date-input blur and clear-button risks, each with a fallback |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| none | | | |

## Suggestions

- T1 needs the Repeat toggle set to "after N days" before typing in the days field; say so in the development step so the test does not hit a missing field.
- The plan says R6 for the days field rests on "no watcher exists". That is true today (`checkField` is only called from `@blur` and the new events), so no extra test is needed.

## Decision

Approved: development can start.
