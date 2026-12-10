---
task: vacation-mode-ui
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: vacation-mode-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 each map to a step and a test (T1–T14) |
| One logical increment; existing behavior keeps working | pass | Today's other states unchanged without `away`; `createAppVuetify()` without an argument keeps today's options (TEST-7) |
| Within the increment budget (files, lines, dependencies) | pass | 10 files, at the edge; own estimate about 280–310 lines (`AwayPeriodSettings.vue` likely nearer 130–140 than 110); no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | one to three tests per requirement; commands listed; picker at 360px and emulator run left to task-testing |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 190 lines; two snippets (`backBody`, the Vuetify wiring) |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (new parts in own components), VUE-2 (one-component state; a component-local GET has precedent in `SettingsView`, `JoinView`), VUE-5 (`fields.away` shown as a key), VUE-6, VUE-7, JS-8 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D29 (no browser zone), D99 (day keys without zone shift), D133 (spread kept by "I'm back"), D135 (UTC day for the form) |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | `backBody` avoids both 400 cases of `checkAway`; adapter and `ro`/`en` exports exist in Vuetify 4.3.6, the locale files hold no `\|` or `@`; `inSpread` matches `heldBack` (last release on `to + k`) |
| Risks identified | pass | one-day period, Vuetify text source, UTC vs household day |

Verified in code: `pickPreferences` drops `away` today; the plan's away answer is `{ day, …, chores: [], later: [], away }` (`api/src/plan.js`), so the away branch must precede `empty`; `VDateInput` range model is `[start, endOfDay(end)]` (local getters in `toDayKey` read the right day); typing a range with the same start and end gives a one-day period.

## Required changes

None.

## Suggestions

- Risks, third bullet: it says Settings fills `range` at setup, but Step 4 fills it from a `watch` on `household.state`; and `updateProfile` in `TodayAway` already updates `household.profile`, so Settings shows the shortened period on its next mount anyway. Drop or reword the bullet in the dev-log.
- `inSpread` keeps the hint until `to + k − 1` even when fewer than `k` chores were held (they come back sooner); acceptable, as the web does not know the count. Worth one line in the known-issues update if the hint text promises chores are still coming.
- `checkRange`, `rangeBody`: take the first and last element of the array, not `[0]` and `[1]`, so a model with more than two dates (typed input, a future Vuetify change) still works.
- Keep `AwayPeriodSettings.vue` under about 200 lines (VUE-1); if it grows, the saved-period display is the natural split.

## Decision

Approved: development can start.
