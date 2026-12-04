---
task: read-api
artifact: pr
branch: read-api
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/6
---

# feat(read-api): add read routes for households, rooms and chores

## Summary

Adds read-only `GET` routes under `/api/households/:householdId` so the web app can read a household, its rooms (with appliances and stored chore counts) and its chores, filtered by room and by due state (`overdue`, `today`, `upcoming`) in the household's time zone. The routes are open until `auth-api` (placeholder TD-read-api-1).

## Changes

- `api/src/dates.js`: `dayKey` and `dueState`, calendar-day boundaries in a time zone with built-in `Intl.DateTimeFormat` (no new dependency).
- `api/src/db/households.js`: storage module with `getHousehold` (no `memberIds`), `listRooms`, `getRoom`, `listChores` (ISO dates, sorted by `nextDueAt`, never-due last).
- `api/src/routes/households.js`: five routes, id allow-list before any read (SEC-9), `roomId` and `due` filters, 404 and 400 in the error format.
- `api/src/app.js`: router mounted before `notFound`; options `householdStore` and `now` for tests.
- Tests: `api/test/dates.test.js`, `api/test/households.test.js` (T1–T8).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test
npm --prefix api run lint
```

The API tests run in the Firebase emulators and need Java 21 on `PATH`. Manual checks (E1–E18 in `test-report.md`): start the emulators and the API, write a `households/{id}` document with `rooms` and `chores`, then call `GET /api/households/<id>/chores?due=today`.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (31 passed, 0 failed) |

## Tech debt

- TD-read-api-1: the routes have no `authenticate` or `requireMember`; any caller can read any household. Removed by `auth-api`.

## Follow-ups

- auth-api: replace the open reads with `authenticate` and `requireMember`.
- seed-data: demo households so the routes return data without hand-written fixtures.
