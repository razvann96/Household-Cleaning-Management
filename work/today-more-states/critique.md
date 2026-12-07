---
task: today-more-states
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: today-more-states, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 map to Steps 2–6 and T1–T9 |
| One logical increment; existing behavior keeps working | pass | C1 fixed: `noticeOf` formats a day only when `until` is set, so the Done snackbar renders as before; T10 keeps the existing tests (keys `today.completed`, `today.alreadyDone` renamed in `TodayView.spec.js` too) |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 230–260 lines, 7 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | `inBody` exists in `TodayView.spec.js:29`; T1 now covers a notice without `until` |
| Concise: under about 200 lines, snippets only for critical parts | pass | 155 lines |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1, VUE-5, VUE-6, VUE-7, JS-8 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D96, D99, D100, D101, D102 |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | none; follow-up today-past-days |
| Snippets correct and secure | pass | `completionBody` and `noticeOf` read correctly; `addDays`/`isDay` exist in `web/src/days.js`; `PostponeDialog` guards `addDays` with `isDay(day)` |
| Risks identified | pass | stale `plan.day`, 360 px, VUE-1 size |

## Required changes

None. C1 (round 1) is resolved in Step 1 and Step 5.

## Suggestions

- Step 5 uses `locale.value`: `TodayView.vue` destructures only `t` from `useI18n()` today; add `locale`.
- `onUndo` currently passes `done.value`; with `done = { completion, action, until }` it must pass `done.value.completion` (the plan says so in Step 5; easy to miss in the edit).

## Decision

approved: development can start.
