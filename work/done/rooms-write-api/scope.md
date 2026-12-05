---
task: rooms-write-api
artifact: scope
version: 1
status: confirmed            # draft | confirmed (only after the user confirms)
branch: rooms-write-api
roadmap_item: rooms-write-api
---

# Scope: Rooms write API

## Goal

A household member can add a room (with its room type's default chores), rename it and delete it through the API; the chores' copies of the room and the room's `choreCount` stay correct.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `POST /api/households/:householdId/rooms` creates a room from a catalog room type, with an optional name (default: the type's catalog name) and `locale` | Given a member and `{ type: "kitchen" }`, when posted, then 201 with `Location` and the room (auto-ID, `appliances: []`, `choreCount` = its chores). |
| R2 | The new room gets its room type's default catalog chores (`buildChores`): `lastDoneAt: null`, first due days staggered by D55 within the new room's chores only, from today in the household's time zone; names in the body's `locale`, else the profile's | Given a new kitchen, when chores are listed with `?roomId=`, then they are the catalog's kitchen chores with `room: { id, name }`, and elastic chores with the same interval get distinct first due days. |
| R3 | `PATCH /api/households/:householdId/rooms/:roomId` changes the name; the same transaction updates `room.name` in every chore of the room (DATA-8; completions keep their copy, see Options) | Given a room with chores, when renamed, then 200 with the room and every chore of the room shows the new name. |
| R4 | `DELETE …/rooms/:roomId` deletes a room that has no chores; "has chores" is a `room.id` query on the chores inside the transaction, never the stored `choreCount` (KI-read-api-2) | Given a room with no chores, when deleted, then 204 and a GET of the room answers 404. |
| R5 | Deleting a room that still has chores answers 409, unless `?cascade=true`, which deletes the room and its chores in one transaction; completions are kept | Given a room with chores, when deleted without `cascade`, then 409 and nothing changes; with `?cascade=true`, then 204 and the room and its chores are gone. |
| R6 | Validation before any read or write (API-5): `type` a catalog room type, `name` trimmed 1–60 characters (optional on POST, required on PATCH), `locale` `ro` or `en`; 400 with `fields` | Given `{ type: "garage", name: "" }` on POST, or `{}` on PATCH, then 400 naming the invalid fields. |
| R7 | A household has at most 30 rooms (`MAX_ROOMS`), checked in the POST transaction; the 31st answers 409 | Given a household with 30 rooms, when a room is posted, then 409 and nothing is written. |
| R8 | Access: any member writes (no owner check); 401 / 404 / 403 as on the read routes (D44); an unknown or malformed `roomId` answers 404 | Given a non-member, when they post a room, then 403 and nothing is written; given an unknown `roomId`, PATCH and DELETE answer 404. |

## Out of scope

- Appliances: add, rename, remove (follow-up `appliances-write-api`); a new room starts with no appliances.
- Changing a room's type; custom room types outside the catalog.
- Owner-only room permissions.
- Renaming the room's copy in past completions.
- Web UI (`rooms-crud-ui`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Delete with chores: 409, opt-in `?cascade=true` | safe default, one call when the user confirms; Google AIP-135 / AEP-135 pattern | one more parameter | chosen |
| Delete with chores: always 409 | simplest | a kitchen has ~10 default chores to delete one by one | rejected |
| Delete with chores: always cascade | one call | silent loss of chores | rejected |
| Default chores on POST, reusing `buildChores` and `firstDueAt` | "everything pre-filled, the user only deletes" (brief); no new code for chores | a bigger transaction | chosen |
| Empty room on POST | smaller | the user adds every chore by hand | rejected |
| Any member writes rooms | rooms are shared household content | — | chosen |
| Owner only (`requireRole`) | stricter | blocks the other members of a shared home | rejected |
| Rooms and appliances in one task | one roadmap item | over the ~300-line budget | rejected (split) |
| At most 30 rooms per household (409) | keeps a household's chores far below the 500-write limit of a time zone change (TD-households-write-api-F1) | one more read in the POST transaction | chosen |
| No room cap | simpler | many POSTs make the PATCH of the time zone answer 500 | rejected |
| A rename leaves completions unchanged (historical snapshot; an explicit exception to DATA-8, recorded in `docs/ARCHITECTURE.md`) | history shows what was done then; 60 days of completions could pass one transaction's limit | old entries show the old room name | chosen |
| A rename updates completions too | strict DATA-8 | many writes per rename, risk of the 500-write limit | rejected |

Sources:

- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://docs.cloud.google.com/firestore/quotas
- https://google.aip.dev/135
- https://thryvlabs.github.io/aep-site-generator/135

## Constraints and assumptions

- Writes run in one Firestore transaction, reads first (DATA-5); a room has tens of chores, far below the 500-write limit.
- Room types, chores and names come from the API's `catalog.json` and `names/{ro,en}.json` (D52, D53); no new dependency.
- Completions keep their `room` copy after a cascade delete, so history survives.
- New rooms get Firestore auto-IDs (20 characters); chore IDs `<roomId>--<choreKey>` stay within `ID_PATTERN` (128 characters); template rooms keep their IDs.
- The seed and `POST /api/households` already store `choreCount`; this task keeps it equal to the room's chores.

## Impact

- Code areas touched: `api/src/routes/households.js` (or a new rooms router), `api/src/db/households.js`, `api/src/validation/` (rooms body parsers), `api/src/catalog/build.js` (reuse), tests.
- Blast radius: medium: new write paths on rooms and chores; existing read routes unchanged.
- Increment budget: fits (rooms only, appliances split off).

## Split and placeholders

Roadmap item 13 is split: this task covers rooms; appliances move to the follow-up `appliances-write-api` (before `rooms-crud-ui`). No placeholder is needed: rooms without appliance routes still work. TD-rooms-chores-views-2 and -F1 move to `appliances-write-api`. TD-households-write-api-F2 is fixed if `routes/households.js` is touched.

## Follow-ups

- appliances-write-api: POST, PATCH and DELETE for a room's appliances (with their default chores, the copies in chores, and the same 409 / cascade rule).

## Open questions

- None
