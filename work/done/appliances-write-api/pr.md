---
task: appliances-write-api
artifact: pr
branch: appliances-write-api
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/14
---

# feat(households): add appliance add, rename and delete routes

## Summary

Any household member can add a catalog appliance to a room through the API (with its default catalog chores), rename it and remove it. A room has at most one appliance per type, and the appliance is identified by that type. A rename updates the appliance's copy in the room's chores in the same transaction. Deleting an appliance that still has chores answers 409 unless `?cascade=true`, which deletes the appliance and its chores and keeps the completions. The Room page now reads appliances only as `{ type, name }`.

## Changes

- `api/src/catalog/build.js`: new `buildNewAppliance` builds the `{ type, name }` entry and the appliance's catalog chores (`appliance` and `room` copies, `lastDoneAt: null`, IDs `<roomId>--<choreKey>`). First due days are staggered among the new chores only (D55).
- `api/src/validation/rooms.js`: `parseAddApplianceBody` (`type` from the catalog, optional trimmed `name` of 1–60 characters, `locale` `ro`/`en`) and `parseRenameApplianceBody` (`name` required). Validation runs before any read (API-5).
- `api/src/db/households.js`: `addAppliance`, `renameAppliance` and `deleteAppliance`. Each runs in one Firestore transaction that reads before it writes (DATA-5) and recomputes `choreCount` from the room's chore query. A chore belongs to an appliance when its `appliance.type` matches; the stored `choreCount` is never used to decide this. A rename updates `appliance.name` in this room's chores of that type (DATA-8); completions keep their historical copy (D61).
- `api/src/routes/households.js`: `POST /api/households/:householdId/rooms/:roomId/appliances` (201 + `Location` + the whole room), `PATCH …/appliances/:type` (200 + room), `DELETE …/appliances/:type[?cascade=true]` (204). `router.param("type")` answers 404 for a non-catalog type. A type the room does not have answers 404 on PATCH and DELETE, and one it already has answers 409 on POST. Any member may write (D60).
- `web/src/views/RoomView.vue`: each appliance chip shows its name, or the catalog translation of its type when the name is empty. This closes TD-rooms-chores-views-2 and -F1.
- Tests: `api/test/appliances-write.test.js` (T1–T8: add, locale and staggering, duplicate, rename, delete, cascade, validation, access); `web/src/views/__tests__/RoomView.spec.js` (T9); `api/test/rooms-write.test.js` (T10: compares `choreCount` with the listed chores, closing TD-rooms-write-api-F1).
- Size: 270 changed production lines in 5 files; no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (from the test report): start the emulators (`npm --prefix api run emulators`), seed them (`npm --prefix api run seed:catalog`, `npm --prefix api run seed`), start the API and get a token with `npm --prefix api run token`. Then, on the seeded `demo-apartment`:

- `POST …/rooms/balcony/appliances` `{ "type": "fridge", "locale": "en" }` gives 201 with `Location …/appliances/fridge`, the room with `{ fridge, "Fridge" }` and `choreCount` 4. `GET …/chores?roomId=balcony` lists the two `balcony--fridge-*` chores with English titles. Posting the fridge again gives 409 and changes nothing.
- `PATCH …/balcony/appliances/fridge` `{ "name": "  Mini fridge  " }` gives 200 and the trimmed name in the room and in both fridge chores. The kitchen's fridge chores keep "Frigider".
- `DELETE …/balcony/appliances/fridge` gives 409 with no query and with `cascade=`, `=1` or `=TRUE`. With `?cascade=true` it gives 204, the fridge and its chores are gone, `choreCount` is 2 and the completions are kept.
- Invalid bodies (`{ "type": "robot", "name": "" }`, `locale: "fr"`, a 61-character name, PATCH `{}`) give 400 naming each field, and nothing is written.
- No token gives 401 and an outsider 403. An unknown household or room gives 404, and so does an appliance the room does not have.
- Browser: `/rooms/hallway` with `[{ windows, "" }, { oven, "Cuptor vechi" }]` shows "Ferestre" / "Cuptor vechi" in Romanian and "Windows" / "Cuptor vechi" in English.

Results: API 76 passed, web 71 passed, lint clean, build succeeds.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None new. Closed: TD-rooms-chores-views-2, TD-rooms-chores-views-F1, TD-rooms-write-api-F1.
- Optional review nit F1: the header comment in `api/src/validation/rooms.js` is ~117 characters; rewrap it the next time the file is touched.

## Follow-ups

- None
