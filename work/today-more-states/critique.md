---
task: today-more-states
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: today-more-states, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 map to Steps 2–6 and T1–T9 |
| One logical increment; existing behavior keeps working | fail | the snackbar text of Step 5 throws for every action except Postpone (C1), so Done breaks too |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 230–260 lines, 7 files, no dependency; `TodayView.vue` 145 → about 185 lines |
| Testable: essential tests mapped to requirements, commands given | pass | `inBody` exists in `TodayView.spec.js`; T6's `2027-01-07` is +31, T1's year turn is right |
| Concise: under about 200 lines, snippets only for critical parts | pass | 141 lines |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1, VUE-5 (checked by `locales.spec.js`), VUE-6 (44 px), VUE-7, JS-8 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D96 menu, D99 native field, D100 `days.js`, D101 Undo, D102 refetch; the API's `checkUntil` and half-minutes default for partial match |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | none; follow-up today-past-days named |
| Snippets correct and secure | fail | C1 |
| Risks identified | pass | stale `plan.day`, 360 px, VUE-1 size |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 5 (snackbar text), Step 1 (`formatDay`) | `day: formatDay(done.until, locale)` is evaluated for every notice, but `until` is `undefined` except for Postpone; `Intl.DateTimeFormat#format` on `new Date("undefinedT00:00:00Z")` throws `RangeError: Invalid time value` (checked with node). Done, Partly done, Skip and Did it yesterday would crash the snackbar render; the existing Done tests (T10) would fail | Format the day only when `until` is set (for example `done.until ? formatDay(done.until, locale) : undefined`, or let `noticeOf` return the params), and state it in the plan; T3 or T10 already covers a non-postpone notice |

## Suggestions

- `PostponeDialog` is always mounted with `:day="plan.plan?.day"`, which is `undefined` before the first load; compute `postponeRange(day)` only when `day` is set, so `addDays(undefined, …)` (also a `RangeError`) can never run, even if Vuetify renders the content eagerly in a later version.
- `today.error.complete` reads "could not be marked done"; with Skip and Postpone using the same message, a neutral text ("could not be recorded") would fit every action.
- Step 2: Done is already `:disabled="pending"` in `PlanRow.vue`; only the ⋮ button needs it.

## Decision

changes-requested: run task-planning again for C1.
