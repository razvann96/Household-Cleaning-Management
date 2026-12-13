---
task: chores-fixed-rule-form
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: chores-fixed-rule-form, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 map to steps 1–6 and T1–T12; R7 keeps today's hidden toggle for a locked rule, so a type change cannot happen there |
| One logical increment; existing behavior keeps working | pass | Web only; `RoomView.spec.js:627` (fixed chore, `dueOn` only) still sends `{ dueOn }`, since `FREQ=WEEKLY;BYDAY=MO` is canonical |
| Within the increment budget (files, lines, dependencies) | pass | Own estimate: 7 production files, about 230–260 lines, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | Each requirement has a success test; R5 and R9 error cases covered; commands given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 187 lines; snippets only for the parser and the canonical diff |
| Follows `docs/standards/` (rule IDs) | pass | JS-8 (pure module), VUE-1 (dialog stays under 200 lines), VUE-5, VUE-6 (`flex-wrap h-auto` is already used in `ChoreMoreOptions.vue:92`), VUE-7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | Day keys in the household zone (D29), picked day reschedules (D71); API allow-list in `api/src/validation/rrule.js` accepts both shapes |
| No over-engineering | pass | Two shapes only; other rules locked, as scoped |
| Placeholders recorded, with what removes them | pass | None; closes TD-rooms-chores-views-3 (`docs/TECH_DEBT.md:15`) |
| Snippets correct and secure | pass | Parser: `PART` limits names to `[A-Z]+`; duplicates, extra parts, ordinals, INTERVAL outside 1–4 give `null`. Diff: `recurrenceOf(toForm(chore))` gives the stored elastic / once values unchanged and a supported rule in canonical form. 2026-12-13 is a Sunday (T3). Romanian 2-form plural falls back to vue-i18n's default rule (`web/src/i18n/index.js:17`), correct for n ≤ 4 |
| Risks identified | pass | Canonical diff, component size, plural call |

## Required changes

None.

## Suggestions

- Step 3: the weekday group's `aria-label` should be the label `rooms.chore.form.weekdays`, not built from `form.weekdays`; the selected state is already announced per button.
- Step 3: Vuetify `v-btn` has a default min-width of 64 px, so seven weekday buttons wrap to two rows at 360 px; consider `min-width="44"` on them so they fit in fewer rows. Check in task-testing.
- Step 1: `defaultFixed` without `today` (`["MO"]`, day 1) is only reached by the dialog's initial `toForm(null)`; a one-line comment saying so avoids a later "why Monday" question.

## Decision

Approved: development can start.
