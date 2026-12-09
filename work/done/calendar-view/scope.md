---
task: calendar-view
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: calendar-view
roadmap_item: calendar-view
---

# Scope: Calendar API (projected due days and past completions)

## Goal

A member can ask the API for a household's calendar over a range of days: the due days of every chore projected from its recurrence, and the completions recorded on past days. That is the data the calendar page (`calendar-view-ui`) will show.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `GET /api/households/:householdId/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD` answers a member with the range, the household's `timezone` and `today`, a `due` list and a `done` list | Given a member and a valid range, when they call the route, then it answers 200 with `from`, `to`, `timezone`, `today`, `due` and `done` |
| R2 | The query is checked before any read: both days are required, each must be a real `YYYY-MM-DD` day, `from` ≤ `to`, at most 42 days in the range, and no repeated parameter | Given `from=2026-02-30`, or `to` before `from`, or a 43-day range, when called, then it answers 400 `Invalid query` with `fields` naming the bad parameter |
| R3 | `due` holds one entry per chore and due day. Each entry has `day` plus a copy of the chore's `id`, `title`, `room`, `assignee`, `minutes` and `importance` | Given a chore due in the range, then `due` has an entry with that `day` and those chore fields |
| R4 | An elastic chore repeats every `everyDays` from its next due day, as if done on each due day | Given an elastic 7-day chore due on day D, when the range is D…D+20, then it appears on D, D+7 and D+14 |
| R5 | A fixed chore appears on each of its rule days in the range (`recurrence.js`) | Given `FREQ=WEEKLY;BYDAY=MO` and a 14-day range starting on a Monday, then it appears on both Mondays |
| R6 | A one-off chore appears only on its due day. A chore without a next due day does not appear | Given a `once` chore due on D, then it appears once, on D |
| R7 | Due entries appear only from today on. An overdue chore appears on today, marked `overdue: true`, and its next occurrences are counted from today | Given an elastic 3-day chore overdue since yesterday and a range that holds today, then it appears on today with `overdue: true`, then on today+3 |
| R8 | `done` holds the completions whose `doneAt` falls in the range's local days, up to today, with their `day`, chore, room, `by`, `status` and `minutes` | Given a completion recorded yesterday and a range that holds yesterday, then `done` has it with `day` equal to yesterday |
| R9 | Only members can call the route. This reuses `requireMember` | Given a signed-in non-member, when they call the route, then it answers 403. Without a token it answers 401 |

## Out of scope

- The web page: day, week and month views, the "Mine" toggle, the Calendar button on Today and the sidebar item. All of these move to `calendar-view-ui`.
- Vacation mode in the projection. Away periods do not move due days on the calendar.
- The daily plan's time budget. The calendar shows due days, not what fits into a day.
- Completions in the future and projected due days in the past.
- iCal feed (`ical-feed`, v2).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Project the occurrences in the API with `recurrence.js` | one source for fixed rules, already tested | a new route | chosen |
| Show only the stored `nextDueAt` (web only) | no API change | one entry per chore, so the week and month views are sparse | rejected (user) |
| Project in the browser | no new route | duplicates the RRULE logic in `web/` | rejected |
| UI library for the follow-up: Vuetify `VCalendar` (core in Vuetify 4.3.6, month/week/day) | already installed, no new dependency | an older API ported from Vuetify 2 | chosen for `calendar-view-ui` |
| FullCalendar (`@fullcalendar/vue3`) / vue-cal | rich views, drag and drop | a new dependency that duplicates Vuetify | rejected |

Sources:

- https://www.mintlify.com/vuetifyjs/vuetify/components/calendar
- https://www.fullcalendar.io/docs/vue
- https://antoniandre.github.io/vue-cal-v4
- https://npm-compare.com/ja-JP/fullcalendar,react-big-calendar,vue-cal

## Constraints and assumptions

- Days are calendar days in the household's `timezone` (D29), with `dayKey`, `addDays` and `startOfDay` from `dates.js`. A postponed chore's stored `nextDueAt` is its next due day.
- The 42-day cap fits a 6-week month grid. It bounds the work at 400 chores (D66) × 42 days.
- Completions are read with the existing `listCompletionsBetween`.

## Impact

- Code areas touched: `api/src/routes/households.js`, a new pure projection module (or `plan.js`/`recurrence.js`), a query parser in `api/src/validation/`, and API tests.
- Blast radius: low. A new read-only route, with no data model change.
- Increment budget: fits, at about 120 lines of production code in 3–4 files.

## Split and placeholders

The roadmap item is split at the user's choice. This task is the API. The page becomes `calendar-view-ui`. No placeholder is needed: the route stands on its own until the page calls it.

## Follow-ups

- calendar-view-ui: Calendar page (`/calendar`) with Vuetify `VCalendar` day, week and month views; due days and past completions styled differently; a "Mine" toggle (my chores plus the shared pool) in the browser; a Calendar button on Today and a sidebar item on desktop.
- calendar-vacation: show a member's away days and the moved due days on the calendar (D133, D134).

## Open questions

- None
