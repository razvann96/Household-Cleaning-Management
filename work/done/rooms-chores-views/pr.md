---
task: rooms-chores-views
artifact: pr
branch: rooms-chores-views
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/8
---

# feat(web): add the rooms page and the room page

## Summary

The Rooms page lists the rooms of a household, and each card opens a Room page with the room's appliances and chores, each with a due badge, minutes, effort, recurrence and last-done date. Loading, empty, error and not-found states are handled. The pages are read-only: Pinia stores for rooms and chores feed them, and the Today page will reuse them. The API now adds a `due` field to every listed chore.

## Changes

- API: `GET /api/households/:householdId/chores` adds `due` (`overdue`, `today`, `upcoming` or `null`) to every chore, computed with `dueState` in the household time zone; the `roomId` and `due` filters keep working (`api/src/routes/households.js`).
- Household ID read from `VITE_DEMO_HOUSEHOLD_ID` (`web/src/config.js`, new `web/.env.example`), marked `TODO(TD-rooms-chores-views-1)` until sign-in exists.
- Rooms store (`web/src/stores/rooms.js`) and chores store (`web/src/stores/chores.js`, chores and household time zone loaded together, `byRoom` in the API's due order), both through `api/http.js`.
- `ChoreRow` component with the translated due badge, details line and "never done" (`web/src/components/ChoreRow.vue`).
- `RoomsView` (cards with name, translated type, appliance and chore counts) and `RoomView` (appliances and chores), lazy routes `/rooms` and `/rooms/:roomId` (`web/src/views/`, `web/src/router/index.js`); the Rooms placeholder is gone.
- Romanian and English texts under the new `rooms` locale feature (`web/src/i18n/locales/rooms/`).
- Tests: API test for `due`; web tests for the config, both stores, `ChoreRow`, both views; `App.spec.js` adjusted for Pinia and the config mock.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual check (done in `test-report.md`, E1–E15): run `npm --prefix api run emulators`, enter a household with a `timezone`, rooms and chores with `recurrence: { type: "elastic", everyDays }` in the emulator UI, put its ID in `web/.env.local` as `VITE_DEMO_HOUSEHOLD_ID`, start both dev servers, then open `/rooms` and a room in Romanian and English, `/rooms/x` (not found, link back to Rooms), and stop the API (translated error, no API message shown).

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 3 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- TD-rooms-chores-views-1: the household ID comes from `VITE_DEMO_HOUSEHOLD_ID`, not from the signed-in user; removed by `auth-web-google` and `onboarding-ui`.
- No code ID: appliance entries are read as a string or `{ type, name }` until `rooms-write-api` fixes the shape (review F1: an entry with neither gives an empty chip).
- No code ID: recurrence text only for `elastic`; removed by `chores-crud-ui`.
- Review F2: Romanian plurals for 20 and more lack "de" ("20 aparate"); a Romanian `pluralRules` entry can fix it.
- Known issue: the Rooms navigation item is not highlighted on `/rooms/:roomId`.

## Follow-ups

- seed-data: fills the demo household so the pages show data without manual entry.
- rooms-crud-ui, chores-crud-ui: forms, and recurrence text for the other recurrence types.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
