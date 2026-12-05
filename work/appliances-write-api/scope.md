---
task: appliances-write-api
artifact: scope
version: 1
status: confirmed            # draft | confirmed (only after the user confirms)
branch: appliances-write-api
roadmap_item: appliances-write-api
---

# Scope: Appliances write API

## Goal

A household member can add an appliance to a room (with its default chores), rename it and remove it through the API; the chores' copies of the appliance and the room's `choreCount` stay correct, and the Room page reads the now fixed `{ type, name }` shape.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `POST /api/households/:householdId/rooms/:roomId/appliances` adds a catalog appliance `{ type, name?, locale? }` (default name: the type's catalog name) and answers with the whole room | Given a member and `{ type: "fridge" }`, when posted, then 201 with `Location` `…/appliances/fridge` and the room, whose `appliances` ends with `{ type: "fridge", name }` and whose `choreCount` equals its chores. |
| R2 | The new appliance gets its catalog chores (`buildChores` selection): `appliance: { type, name }`, `room: { id, name }`, `lastDoneAt: null`, first due days staggered (D55) among the new chores only; names in the body's `locale`, else the profile's | Given a fridge added to a kitchen, when chores are listed with `?roomId=`, then the fridge's catalog chores are there with the appliance copy and IDs `<roomId>--<choreKey>`. |
| R3 | One appliance per type per room: adding a type the room already has answers 409 and writes nothing | Given a room with a fridge, when a fridge is posted, then 409 and the room and its chores are unchanged. |
| R4 | `PATCH …/appliances/:type` renames the appliance; the same transaction updates `appliance.name` in the room's chores of that type (DATA-8; completions keep theirs, D61) | Given a fridge with chores, when renamed, then 200 with the room and every fridge chore of the room shows the new name. |
| R5 | `DELETE …/appliances/:type` removes an appliance with no chores; "has chores" is a query on the room's chores filtered by `appliance.type`, never `choreCount` | Given an appliance with no chores, when deleted, then 204 and the room no longer lists it. |
| R6 | Deleting an appliance that still has chores answers 409, unless `?cascade=true` (exactly, D59), which removes it and its chores in one transaction and lowers `choreCount`; completions are kept | Given a fridge with chores, without `cascade` then 409 and nothing changes; with `?cascade=true` then 204, the fridge and its chores are gone and `choreCount` equals the remaining chores. |
| R7 | Validation before any read or write (API-5): `type` a catalog appliance, `name` trimmed 1–60 (optional on POST, required on PATCH), `locale` `ro` or `en`; 400 with `fields` | Given `{ type: "robot", name: "" }` on POST, or `{}` on PATCH, then 400 naming the invalid fields. |
| R8 | Access: any member (D60); 401 / 404 / 403 as on the other household routes (D44); an unknown room, or an appliance type the room does not have (or not a catalog type), answers 404 on PATCH and DELETE | Given a non-member, when they post an appliance, then 403 and nothing is written; given a room without a fridge, PATCH and DELETE of `/appliances/fridge` answer 404. |
| R9 | `RoomView.vue` reads appliances only as `{ type, name }`: the name, else the catalog translation of the type (closes TD-rooms-chores-views-2 and -F1) | Given an appliance `{ type: "fridge", name: "" }`, when the Room page renders, then the chip shows the catalog's translated fridge name. |

## Out of scope

- Two appliances of the same type in one room; custom appliance types outside the catalog; changing an appliance's type.
- Restricting appliances by room type (the catalog has no such rule).
- Renaming or deleting the appliance's copy in past completions.
- Web UI for appliance writes (`rooms-crud-ui`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Identify by catalog type, one per room (`/appliances/:type`) | no stored-shape change or migration; matches chore IDs `<roomId>--<choreKey>` | no two fridges in one room | chosen |
| Generated appliance ID | duplicates allowed | changes the stored shape, seed, `households-write-api` and chore IDs | rejected |
| Appliances stay an array in the room, rewritten whole in the transaction | one read per room (DATA-3, D27); a room has at most 15 | read-modify-write (fine inside a transaction) | chosen |
| Appliances as a subcollection | independent documents | an extra read per room page; migration | rejected |
| Default catalog chores on POST | "everything pre-filled" (brief), as D60 | a bigger transaction (≤ 2 chores) | chosen |
| Appliance chores found by `room.id` query, filtered by `appliance.type` in memory | reuses `roomChores`; no composite-index question | reads the room's chores (tens) | chosen |
| Two equality filters (`room.id`, `appliance.type`) | fewer documents read | index merging is documented for Datastore mode only | rejected |
| Response: the whole room | the store replaces one room, with `choreCount` | larger body | chosen |
| Delete with chores: 409, opt-in `?cascade=true` (D59) | same rule as rooms | — | chosen |

Sources:

- https://cloud.google.com/firestore/docs/samples/firestore-data-set-array-operations
- https://firebase.blog/posts/2018/08/better-arrays-in-cloud-firestore
- https://docs.cloud.google.com/datastore/docs/concepts/optimize-indexes
- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://google.aip.dev/135

## Constraints and assumptions

- Writes run in one Firestore transaction, reads first (DATA-5); an appliance has 1–2 catalog chores, a room tens.
- Appliance types, chores and names come from `catalog.json` and `names/{ro,en}.json` (D52, D53); no new dependency.
- The stored shape `{ type, name }` is the one `buildRooms` and the seed already write; `choreCount` is recomputed from the chore query in each transaction.
- No new cap: the 15 catalog types bound a room's appliances; chore growth stays covered by TD-households-write-api-F1.

## Impact

- Code areas touched: `api/src/routes/households.js`, `api/src/db/households.js`, `api/src/validation/` (appliance parsers), `api/src/catalog/build.js` (one builder), `web/src/views/RoomView.vue`, tests.
- Blast radius: medium: new write paths on rooms and chores; read routes unchanged; one small web change.
- Increment budget: fits (about 200 lines in 5–6 files).

## Split and placeholders

Not needed. TD-rooms-write-api-F1 (hard-coded `choreCount` in `rooms-write.test.js`) is fixed if that test file is touched.

## Follow-ups

- None

## Open questions

- None
