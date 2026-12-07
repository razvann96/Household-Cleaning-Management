---
task: today-room-checkoff
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: today-room-checkoff, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R11 mapped to steps and T1–T12; R11's 44 px now stated for the checkbox and the toggle |
| One logical increment; existing behavior keeps working | pass | `undo` keeps its behavior through `remove`; the Postpone notice and Undo keep their path; no existing test edited |
| Within the increment budget (files, lines, dependencies) | pass | 6 production files; own estimate ~280–300 code lines plus ~40 JSON; no dependency. Tight; the fallback (Undo all split off, TD-1) is still described |
| Testable: essential tests mapped to requirements, commands given | pass | 1–3 tests per requirement; `get` routed by path; commands and the 360 px manual check given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 234 lines, over the guide (see suggestions); snippets limited to the critical parts |
| Follows `docs/standards/` (rule IDs) | pass | VUE-6 now met (C1); VUE-1, VUE-5, VUE-7, TEST-7 respected |
| Consistent with `docs/ARCHITECTURE.md` | pass | store owns the write and refresh (D102); snackbar with Undo (D105); room names from the chores' copies (DATA-8) |
| No over-engineering | pass | each helper serves a requirement |
| Placeholders recorded, with what removes them | pass | none; conditional TD-1 described |
| Snippets correct and secure | pass | verified: `--v-selection-control-size: 40px` is set on `.v-selection-control--density-default` inside `@layer vuetify-components` (`VSelectionControl.css:1,37`), so the unlayered scoped `:deep` rule on the same element wins; `ChoreMoreOptions.vue:87` toggle pattern matches; chores carry `due` (`api/src/routes/households.js:69`); `plan.js` `undo` refactor keeps the 404 rule |
| Risks identified | pass | `skipped` naming, sequential DELETEs, view size, shared chores store, checkbox CSS variable |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none; C1 of round 1 is resolved (Step 3: `room-check` scoped rule, toggle as `ChoreMoreOptions`) | — |

## Suggestions

- Step 3 says unticking deletes the key; make sure ticking an unticked row sets it to `"done"` (R5 "Done by default").
- `notice` in `TodayView.vue` destructures `completion` today: branch on the room shape before that line, or the room notice reads `undefined.chore`.
- The plan is 234 lines; the next revision (if any) can drop the "Changes since the previous version" detail to stay near 200.

## Decision

approved: development can start.
