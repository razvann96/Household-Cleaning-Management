---
task: onboarding-exclusions
artifact: scope
version: 1
status: draft            # draft | confirmed (only after the user confirms)
branch: onboarding-exclusions
roadmap_item: onboarding-exclusions
---

# Scope: Leave rooms, appliances and chores out when creating a household

## Goal

`POST /api/households` accepts an optional list of rooms, appliances and chores to leave out of the chosen template, so a new household starts with only the items the user wants. This is the API half of roadmap item 22; the tick list on the onboarding page (`onboarding-tick-list`) follows.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The body takes an optional `exclude: { rooms?, appliances?, chores? }`: `rooms` are room IDs (`kitchen`, `bedroom-2`), `appliances` are `{ roomId, type }`, `chores` are chore IDs (`<roomId>--<choreKey>`), all IDs as the template builds them | Given the house template and `exclude: { rooms: ["bedroom-2"] }`, then 201 and `GET .../rooms` lists 10 rooms without `bedroom-2` |
| R2 | An excluded room is dropped with its appliances and all its chores | Given `exclude.rooms: ["kitchen"]`, then no chore has `room.id` `kitchen` and no other room is changed |
| R3 | An excluded appliance is dropped from its room's `appliances` with its catalog chores; the room's own chores stay | Given `exclude.appliances: [{ roomId: "kitchen", type: "fridge" }]`, then the kitchen lists no fridge and no fridge chore, and its other chores remain |
| R4 | An excluded chore is the only thing dropped; one already covered by an excluded room or appliance is accepted, not an error | Given `exclude.chores: ["kitchen--<key>"]`, then that chore is missing and its siblings remain; given the same ID with `kitchen` also excluded, then 201 |
| R5 | Each room's `choreCount` equals the chores written for it; first due days stay deterministic and inside `[today, today + everyDays − 1]` | Given any exclusion, then every room's `choreCount` equals its `GET .../chores` count |
| R6 | Validation before any write (API-5, SEC-9): `exclude` is an object of arrays of strings, at most 200 entries in all; an ID or appliance the chosen template lacks, or excluding every room, answers 400 `fields.exclude` and nothing is written | Given `rooms: ["attic"]`, `appliances` naming a type the room lacks, a malformed `exclude`, or every room excluded, then 400 `fields.exclude`, and the caller's `householdIds` is unchanged |
| R7 | Without `exclude` (or with empty arrays) the household is the whole template, as before | Given the existing create tests with no `exclude`, then they pass unchanged |

## Out of scope

- The onboarding tick list (`v-treeview`) and any web change: `onboarding-tick-list`.
- Changing a household's rooms, appliances or chores after creation (the existing write routes do that).
- Excluding by catalog key across templates, or exclusions in the demo seed.
- A new Firestore field or index: the stored household is the same shape as before.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| One `exclude` object of ID lists | uses the IDs the template already builds; an absent field means "all"; a catalog addition appears by default | the client must know the IDs (it gets them from the template summary and catalog, in the tick-list task) | chosen (user) |
| Include lists (what to keep) | explicit | up to ~100 IDs per request; new catalog items silently dropped | rejected (user) |
| Create, then delete unticked items through the DELETE routes | no API change | many requests, not atomic | rejected (as in `onboarding-ui`) |
| Reject unknown IDs and an empty home with 400 | catches stale clients and typos; a home needs a room | a stale client must refresh | chosen (user) |
| Ignore unknown IDs | tolerant | fails silently | rejected (user) |
| Cascade down; a child of an excluded parent is accepted | a UI cannot cause a 400 by unticking a parent and a child | the API ignores redundant entries | chosen (user) |

Sources:

- `api/src/catalog/build.js` (`buildNewHousehold`, `buildRooms`, `buildChores`: the IDs and the shape to filter)
- `work/done/households-write-api/scope.md`, `work/done/onboarding-ui/scope.md` (the earlier slices)

## Constraints and assumptions

- Hand validation in `api/src/validation/households.js` (D8, no validation library); one transaction as today (DATA-5).
- Filtering happens in the pure `buildNewHousehold`, so it takes no clock and no store (JS-8); the route passes the parsed `exclude` through `build`.
- The existing limits stay: 10 owned households, 400 chores per household, `choreCount` always equal.
- The template's rooms, appliances and chore IDs come from the API's own catalog (`api/src/catalog/catalog.json`), not from the request.

## Impact

- Code areas touched: `api/src/validation/households.js` (parse `exclude`), `api/src/catalog/build.js` (filter), `api/src/routes/households.js` (pass it), API tests; `docs/ARCHITECTURE.md` and `README.md` through task-doc-updates.
- Blast radius: low. The new field is optional and the default path is unchanged; no data migration, no web change.
- Increment budget: fits (well under 300 production lines and 10 files; no new dependency).

## Follow-ups

- onboarding-tick-list: untick rooms, appliances and chores on the onboarding page, sent as `exclude` (already listed).

## Open questions

- None
