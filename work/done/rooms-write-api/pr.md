---
task: rooms-write-api
artifact: pr
branch: rooms-write-api
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/13
---

# feat(households): add room create, rename and delete routes

## Summary

Any household member can add a room through the API (with its room type's default catalog chores, staggered from today), rename it and delete it. A rename updates the room's copy in its chores in the same transaction; deleting a room that still has chores answers 409 unless `?cascade=true`, which deletes the room and its chores and keeps the completions. A household has at most 30 rooms. Appliances are a follow-up (`appliances-write-api`).

## Changes

- `api/src/catalog/build.js`: the first-due-day staggering moves unchanged into exported `scheduleChores`; new `buildNewRoom` builds one room and its default chores (reused by `buildNewHousehold`).
- `api/src/validation/households.js` and new `api/src/validation/rooms.js`: shared `checkName`, `collect`, `checkLocale`; `parseCreateRoomBody` (`type` from the catalog, optional trimmed `name` of 1–60 characters, `locale` `ro`/`en`) and `parseRenameRoomBody` (`name` required). Validation runs before any read (API-5).
- `api/src/db/households.js`: `MAX_ROOMS = 30`; `createRoom`, `renameRoom`, `deleteRoom`, each one Firestore transaction that reads before it writes (DATA-5). `deleteRoom` decides on a `room.id` query on the chores, never on the stored `choreCount`; a rename updates `room.name` in every chore of the room (DATA-8), completions keep their historical copy.
- `api/src/routes/households.js`: `POST /api/households/:householdId/rooms` (201 + `Location`), `PATCH …/rooms/:roomId` (200), `DELETE …/rooms/:roomId[?cascade=true]` (204); `router.param("roomId")` answers 404 for an unknown or malformed ID; 409 messages in `ROOM_CONFLICTS`; fixes TD-households-write-api-F2.
- Tests: `api/test/rooms-write.test.js` (T1–T8: create, locale and staggering, validation, room cap, access, rename, delete, cascade).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (from the test report): start the emulators (`npm --prefix api run emulators`), seed them (`npm --prefix api run seed:catalog`, `npm --prefix api run seed`), start the API and get a token with `npm --prefix api run token`. Then, on the seeded `demo-apartment` as the member `demo-apartment-2`:

- `POST …/rooms` `{ "type": "office", "locale": "en" }` gives 201 with `Location`, `name: "Office"`, `appliances: []`, `choreCount` 3; `GET …/chores?roomId=<id>` lists the 3 office chores with English titles, `lastDoneAt: null` and the two 7-day chores on different days.
- Invalid bodies (`{ "type": "garage", "name": "" }`, `{}`, a 61-character name, `locale: "fr"`) give 400 naming each field, and nothing is written.
- `PATCH …/rooms/<id>` `{ "name": "  Bucătăria mare " }` gives 200 with the trimmed name, and every chore of the room shows it; completions keep the old name.
- `DELETE` a room with chores gives 409 (also with `cascade=TRUE`, `=1`, `=false`); `?cascade=true` gives 204, the room and its chores are gone, the completions stay.
- An outsider gets 403, no token 401, an unknown room 404; a household with 30 rooms answers 409 to a new room (6 parallel POSTs at 27 rooms: 3 × 201, 3 × 409).

Results: API 68 passed, web 71 passed, lint clean, build succeeds.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 3 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None new. Fixed: TD-households-write-api-F2.

## Follow-ups

- appliances-write-api: POST, PATCH and DELETE for a room's appliances, with their default chores, the copies in chores and the same 409 / cascade rule.
