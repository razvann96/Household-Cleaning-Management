---
task: calendar-view-ui
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: calendar-view-ui
roadmap_item: new (follow-up calendar-view-ui of calendar-view)
---

# Scope: Calendar page (day, week and month views)

## Goal

A member can open a Calendar page and see the household's chores due from today on and the completions of past days in a month, week or day view. They can narrow the view to their own chores and open a chore's room from an entry.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A signed-in member with a household opens `/calendar`, which loads `GET .../calendar?from&to` for the days the current view shows | Given the week view of a week, when the page opens, then it requests that week's first and last day and shows the answer's entries on their days |
| R2 | Month, week and day views come from Vuetify `VCalendar`, with no hourly grid; the week or month view is the default (week on phones, month on desktop) | Given a desktop width, when the page opens, then the month view shows; given a phone width, the week view shows |
| R3 | Previous, Today and Next move by the view's period and reload; a view switch keeps the focused day; navigation stops at the API window (365 days back, 730 ahead, D139) | Given the month view, when Next is pressed, then the next month's range is requested; at the window's end, Next is disabled |
| R4 | Entries are styled by kind: due in primary, overdue in error, done and partly done in success with a check, skipped and postponed muted | Given a due, an overdue, a done and a skipped entry, then each has its own colour and the done one its check icon |
| R5 | Tapping an entry opens its chore's room page; tapping a day or "+N more" opens that day in the day view | Given an entry in room R, when tapped, then the route is `/rooms/R`; when a day's number is tapped, then the day view shows that day |
| R6 | A "Mine" switch, off on each visit, keeps due entries assigned to me or to the shared pool and completions done by me, without a new request | Given a pool chore, another member's chore and my completion, when Mine is on, then the other member's chore is hidden and the rest stay |
| R7 | Loading, error (with Retry) and empty states as on the other pages; an answer to an older request is dropped | Given a failed request, then an error with Retry shows; when Retry succeeds, the entries show |
| R8 | A Calendar item in the desktop sidebar and a Calendar button on Today lead to `/calendar` | Given the desktop layout, then the sidebar has Calendar; given Today, when the button is tapped, then the route is `/calendar` |
| R9 | Texts in Romanian and English; the title, weekday names and first weekday follow the app language (D180) | Given English, then the month title and weekday names are English; switching to Romanian changes them |

## Out of scope

- Away days and due days moved by vacation mode (`calendar-vacation`).
- Actions from the calendar (Done, postpone), drag and drop, a chore detail page.
- A Calendar item in the mobile bottom navigation (it already has five items).
- Remembering the Mine switch or the view between visits.
- Any API change; iCal feed (`ical-feed`, v2).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Vuetify `VCalendar` (core in the installed 4.3.6: `type` month/week/day, `events`, `change` event) | installed, localized through the vue-i18n adapter, no new dependency | API ported from Vuetify 2; week/day are hourly grids (hidden, entries in the all-day row); no built-in header | chosen (calendar-view, user) |
| Own day list for the day view | readable on phones | more own code | rejected (user) |
| FullCalendar (`@fullcalendar/vue3`) / vue-cal | rich views | a new dependency duplicating Vuetify | rejected (calendar-view) |

Sources:

- Installed source: `web/node_modules/vuetify/lib/components/VCalendar/` (the docs site renders client-side and could not be read)
- https://www.mintlify.com/vuetifyjs/vuetify/components/calendar
- https://www.fullcalendar.io/docs/vue
- https://antoniandre.github.io/vue-cal-v4

## Constraints and assumptions

- The API (calendar-view, D137–D139) is unchanged: at most 42 days per request; a month grid of up to 6 weeks fits.
- Days are the API's household day keys (D29), used as all-day events without any client zone shift (D99).
- `assignee` is a member uid or `null` (pool); a completion's `by.uid` is who did it.

## Impact

- Code areas touched: a new `CalendarView.vue`, a calendar store, a pure helper (range of a view, entries to events, Mine filter), the router, `AppNavigation.vue`, `TodayView.vue`, the RO/EN locale files.
- Blast radius: low. A new read-only page; two small additions to existing navigation.
- Increment budget: fits, at about 250–300 lines in 7–8 files.

## Split and placeholders

None needed.

## Follow-ups

- calendar-vacation: unchanged, still open.

## Open questions

- None
