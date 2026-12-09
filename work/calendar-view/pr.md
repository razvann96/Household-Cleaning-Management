---
task: calendar-view
artifact: pr
branch: calendar-view
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/39
---

# feat(calendar): add the household calendar API

## Summary

A member can ask the API for a household's calendar over a range of days: `GET /api/households/:householdId/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD` answers with every chore's due days projected from its recurrence (from today on, overdue chores on today) and the completions recorded on the range's past days. It is the data the calendar page (`calendar-view-ui`) will show; read-only, with no data model change.

## Changes

- `api/src/validation/calendar.js` (new): `parseCalendarQuery` checks the range before any read: both days required, real `YYYY-MM-DD` days, `from` ≤ `to`, at most 42 days, no repeated parameter, and a window of 365 days back and 730 days ahead (keeps years past 9999 and year 0000 out of the date arithmetic and Firestore).
- `api/src/calendar.js` (new): pure `projectDue` (elastic chores every `everyDays`, fixed chores on their rule days, one-off chores once; overdue chores on today with `overdue: true`; entries carry only `day`, `id`, `title`, `room`, `assignee`, `minutes`, `importance`) and `withDay`, which adds the local day to completions.
- `api/src/recurrence.js`: exports `nextOccurrenceDay` for the projection; behavior unchanged.
- `api/src/routes/households.js`: the `GET /:householdId/calendar` route, behind the existing `requireMember` (401/404/403); each read is skipped when its part of the range does not exist.
- Tests: `api/test/calendar.test.js` (projection) and `api/test/calendar-api.test.js` (HTTP, on the emulators).
- Production code: 183 added and 2 removed lines in 4 files.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual check: start the emulators, seed the demo data and the API (`npm --prefix api run dev`), then call `GET /api/households/demo-apartment/calendar?from=2026-12-01&to=2026-12-31` with a member's token. Expect 200 with `from`, `to`, `timezone`, `today`, `due` and `done`; each elastic and fixed chore's days match its `nextDueAt` and recurrence; a 43-day range, `from=2026-02-30` or a reversed range answer 400 `Invalid query` naming the field; a non-member gets 403 and a request without a token 401.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (API 188, web 241; 14 exploratory checks) |

## Tech debt

- None

## Follow-ups

- calendar-view-ui: the Calendar page (`/calendar`) with Vuetify `VCalendar` day, week and month views, a "Mine" toggle, a Calendar button on Today and a sidebar item; it must keep its ranges within 42 days and the 365/730-day window.
- calendar-vacation: show a member's away days and the moved due days on the calendar.
