---
task: calendar-view-ui
artifact: pr
branch: calendar-view-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/55
---

# feat(calendar-view-ui): add the calendar page with month, week and day views

## Summary

A member can open a Calendar page (`/calendar`) and see the household's chores due from today on and the completions of past days in a month, week or day view (Vuetify `VCalendar`, no hourly grid; month on desktop, week on phones). Entries are coloured by kind, open their room's page, and a "Mine" switch narrows them to my chores, the shared pool and my completions. The sidebar and Today link to the page. No API change and no new dependency.

## Changes

- `web/src/calendarView.js` (new): pure helper on UTC day keys (D99): first weekday per language (RO Monday, EN Sunday), the visible range of a view (whole month grid, ≤ 42 days), the API window (today −364 / +729, D139) and its clamp, period steps, the title, the Mine filter and the answer-to-events mapping with theme colour roles (D173).
- `web/src/stores/calendar.js` (new): `useCalendarStore` loads `GET .../calendar?from&to` and drops answers to older requests.
- `web/src/views/CalendarView.vue` (new): the page: loading, error with Retry and empty states; `v-calendar` with `interval-count="0"`, a 44 px day button that opens the day view, entries as links to `/rooms/<id>` with a check icon on done ones; every change of the focused day is clamped to the window.
- `web/src/components/CalendarToolbar.vue` (new): Previous / Today / Next (disabled at the window's ends), the period title, the Month / Week / Day toggle and the Mine switch.
- `web/src/router/index.js`: lazy `/calendar` route, `requiresAuth`.
- `web/src/components/AppNavigation.vue`: Calendar item after Chores in the desktop sidebar only; the bottom navigation keeps five items.
- `web/src/views/TodayView.vue`: a Calendar button after "Check off a room".
- `web/src/i18n/locales/calendar/{ro,en}.json` (new): the page's texts; the title, weekday names and first weekday follow the app language (D180).
- Tests: `calendarView.spec.js`, `stores/__tests__/calendar.spec.js`, `views/__tests__/CalendarView.spec.js` (new); `App.spec.js`, `TodayView.spec.js` (updated).
- Production code: 443 added and 1 removed lines in 7 code files and 2 locale files, over the ~300-line budget; the overrun was accepted by the user on 2026-12-11 to keep the full scope.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (emulators seeded, both dev servers running, signed in as `demo-apartment-2`):

- 1280 px: sidebar → Calendar opens the month view of December 2026 with one request for the grid (`2026-11-30…2027-01-03` in RO); Next / Prev / Today move by month; the day button opens the day view, and Week / Day keep the focused day.
- Next and Prev stop at the window's ends (disabled, no 400); "Mine" hides other members' chores without a new request; an entry opens its room page.
- EN shows "December 2026" with Sunday first and reloads `2026-11-29…2027-01-02`.
- 360 px: Today → Calendar opens the week view, no Calendar item in the bottom navigation, no horizontal scroll.
- A failed request shows an error with Retry; signed out, `/calendar` redirects to sign-in.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved (F1 known limitation, F2 nit accepted) |
| Tests | `test-report.md`, round 1 | pass (API 237, web 359; 16 exploratory checks) |

## Tech debt

- None

Known limitations, for `docs/KNOWN_ISSUES.md`: month entries are 24 px and the week/day header day button 40 px (below 44 px; the 44 px day button and the day view are the accessible path); at 360 px the week view's day columns are ~31 px, so titles are cut (colour and icon still show the kind); "+N more" never appears because month cells grow to fit, so its handler was not exercised.

## Follow-ups

- calendar-vacation: show a member's away days and the due days moved by vacation mode on the calendar.
