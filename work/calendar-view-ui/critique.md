---
task: calendar-view-ui
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: calendar-view-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 each map to a step and a test; R2's "no hourly grid" relies on a wrong prop value (C1) |
| One logical increment; existing behavior keeps working | pass | new read-only page; `App.spec.js` and `TodayView.spec.js` updated for the two navigation additions |
| Within the increment budget (files, lines, dependencies) | pass | own count: helper ~100, store ~45, page ~150–170, router 6, navigation ~10 (item + filtered list), Today ~8 → about 320 lines in 10 files (11 with the toolbar split), at the edge of "about 300 / 10"; no new dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T15; T7 does not check the absence of the hourly grid (C1) |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~190 lines; two snippets |
| Follows `docs/standards/` (rule IDs) | fail | VUE-6: 24 px month entries are left to "if task-code-review asks" (C2); VUE-1, VUE-2, VUE-3, VUE-4, VUE-5, JS-8 followed |
| Consistent with `docs/ARCHITECTURE.md` | pass | D29, D99, D139, D173, D180 respected; answer shape matches `households.js` and the Chore/Completion model (`room: { id, name }`, `by.uid`); route name `room` exists |
| No over-engineering | pass | one helper, one store, one page; the conditional toolbar split is the only extra |
| Placeholders recorded, with what removes them | fail | the 24 px entries are a known deviation but the table says none (C2) |
| Snippets correct and secure | fail | `:interval-count="0"` passes the number 0, and Vuetify 4.3.6 reads `parseInt(String(props.intervalCount \|\| 24))` (`composables/calendarWithIntervals.js`), so 0 becomes 24 and week/day show the hourly grid (C1). `eventsOf` is correct: the event's own `color` is used (`e.color \|\| props.eventColor`); handlers get `(nativeEvent, data)` with `data.date` |
| Risks identified | pass | VCalendar port, 24 px entries, `surface-variant` contrast, browser vs household day |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 3 (template 3), Tests T7 | `:interval-count="0"` is falsy, so Vuetify falls back to 24 intervals: week and day views show the hourly grid, against R2. T7 only checks the range, so the bug would pass | Pass the string: `interval-count="0"` (`"0" \|\| 24` is `"0"`, parsed to 0 and clamped by `effectiveIntervalCount`). Extend T7: in the week view an entry renders and no `.v-calendar-daily__interval` element exists |
| C2 | Risks, Placeholders and tech debt | Month entries are 24 px, below VUE-6's 44 px; the plan records it only "if task-code-review asks", so the decision is left open | Decide now: either record it in the Placeholders table (and `tech-debt.md`) with what removes it, or state in the plan that it is accepted under VUE-6 because the 44 px day-number button opens the day view with 44 px entries, to be listed in `docs/KNOWN_ISSUES.md` |

## Suggestions

- T13: weekday names come from VCalendar's own locale (`provideLocale` in `calendarBase.js`), which follows vue-i18n only through `createAppVuetify(i18n)` (D180); mount the T13 page with that factory and the app's i18n instance, or the names stay English in both languages.
- Size: the page estimate (~140) is the soft number; decide the toolbar split at the start of development instead of at the end, so the file count is known.
- `"+N more"` is a `div` with no keyboard access; the day-number button covers keyboard users, which is enough for R5.

## Decision

changes-requested: run task-planning again for C1 and C2.
