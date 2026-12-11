---
task: calendar-view-ui
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: calendar-view-ui, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 map to Steps 1–5 and T1–T15; R2's "no hourly grid" now tested (T7) |
| One logical increment; existing behavior keeps working | pass | new read-only page; `App.spec.js` and `TodayView.spec.js` updated; bottom navigation stays at five items |
| Within the increment budget (files, lines, dependencies) | pass | 9 files; own estimate ~310–320 lines (helper ~100, store ~45, page ~110–120, toolbar ~55, rest ~24), at the edge of "about 300"; no new dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T15, one to three per requirement; commands given |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~186 lines; two snippets |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (toolbar split, Today at ~198 lines), VUE-2/3/4, JS-8; VUE-6: own 44 px day button, 24 px month entries an explicit accepted limitation |
| Consistent with `docs/ARCHITECTURE.md` | pass | D29, D99, D139 (one-day margin), D173, D180 respected |
| No over-engineering | pass | one helper, one store, one page, one toolbar component |
| Placeholders recorded, with what removes them | pass | none; the 24 px decision goes to `docs/KNOWN_ISSUES.md` |
| Snippets correct and secure | pass | `interval-count="0"`: `parseInt(String("0" \|\| 24))` is 0, clamped by `effectiveIntervalCount` (`calendarWithIntervals.js:64,76`); `.v-calendar-daily__interval` exists (`VCalendarDaily.js:196`); slot `day-label` gets the day timestamp (`VCalendarWeekly.js:145`, `date`, `day`, `present`); a string `modelValue` is emitted as `day.date` (`VCalendar.js:219`); `createAppVuetify(i18n)` exists |
| Risks identified | pass | VCalendar port with fallback, day-label layout, muted contrast, browser vs household day |

## Required changes

None.

## Previous required changes

| ID | Status |
| --- | --- |
| C1 | resolved: static `interval-count="0"`; T7 checks an entry in the week view and no `.v-calendar-daily__interval` |
| C2 | resolved: 24 px month entries accepted under VUE-6 with a 44 px path (own day button, day view), listed in `docs/KNOWN_ISSUES.md` by task-doc-updates |

## Suggestions

- `v-model="focus"` registers `onUpdate:modelValue`, so Vuetify also changes the focus on a weekday-header click in the week view (`VCalendar.js:277`); harmless, but check in T10 that this does not trigger an extra load beyond the range watch.
- Check early in development that `isAdapterValue` does not treat the day-key string as an adapter value (`VCalendar.js:216`); if it does, the emitted value is a Date-like object and `focus` must be converted with `toDayKey`.
- Week and day headers keep Vuetify's 40 px day buttons (`day-label-header`); not needed for R5, so leave them, but mention them in the same known issue.

## Decision

approved: development can start.
