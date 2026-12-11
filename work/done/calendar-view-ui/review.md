---
task: calendar-view-ui
artifact: review
round: 1
plan_version: 2
reviewed_commit: f0369c6    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: calendar-view-ui, round 1

## Reviewed

- `git diff main...f0369c6`: 19 files, +1332 / -5 lines (production code: 7 code files and 2 locale files, 443 lines added; over budget, accepted by the user on 2026-12-11, see `dev-log.md`)
- build: succeeds; test: API 237 passed, web 359 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `459744c` | 1. Pure helper `calendarView.js` | conforms; UTC day keys only (D99); month grid range, window −364 / +729 and month step across the year end checked by T1, T2 |
| 2 | `17a02b0` | 2. Store `stores/calendar.js` | conforms; generation check in both paths, same pattern as `history.js` |
| 3 | `9b573f6` | 3. Page `CalendarView.vue` (with 5. Texts) | conforms; `interval-count="0"` static (C1); one load watch; `#day-label` 44 px button (C2); `click:more` signature `(nativeEvent, { ...day })` checked in the installed Vuetify source; deviations justified (locale files earlier, `views.label`, T8 setup) |
| 4 | `f0e11aa` | 4. Route, navigation, Today | conforms; `desktopOnly` item, bottom navigation keeps five; `TodayView.vue` at 199 lines (VUE-1) |
| 5 | `0641c18` | fix found before review: focus outside the window | conforms; `moveTo` is the only writer of `focus` (toolbar, `openDay`, VCalendar's `update:model-value`); regression test added |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/views/CalendarView.vue:120` (`v-calendar`, week and day views) | Vuetify's own week/day header day button is 40 px and only moves the focus; plan C2 covered only the month day button | VUE-6 | Accepted as a known limitation: task-doc-updates lists it in `docs/KNOWN_ISSUES.md` next to the 24 px month entries (C2) |
| F2 | nit | `web/src/views/CalendarView.vue:36` | Until this visit's first answer arrives, `today` comes from the store's answer of an earlier visit; if the tab stayed open several days, the window start can lie more than the one-day margin before the API's (D139), and a request at that edge gets a 400 (error state with Retry) | — | None required; accepted (the window is right again after the first answer) |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none needed; no `TODO` in the diff)
- Accepted as debt in this review: F1 (known limitation, `docs/KNOWN_ISSUES.md`), F2 (nit)

## Decision

approved: continue with task-testing. Check there by eye: "+N more" in the month view and the week header layout (not covered by jsdom), and the `surface-variant` entries in both themes.
