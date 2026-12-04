---
task: read-api
artifact: scope
version: 1
status: confirmed
branch: read-api
roadmap_item: read-api
---

# Scope: Read API for households, rooms and chores

## Goal

The web app (items 7–8) can read a household, its rooms with their appliances and chore counts, and its chores filtered by room and due state, over `GET` routes under `/api/households/:householdId`. Until `auth-api`, any caller can read any household (placeholder).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `GET /api/households/:householdId` returns the household (`id`, `name`, `timezone`, `ownerId`, `members`; no `memberIds`) | Given a stored household, when requested, then 200 with those fields and no `memberIds` |
| R2 | `GET /api/households/:householdId/rooms` returns the rooms with `appliances` and the stored `choreCount`, ordered by name | Given two rooms, when requested, then 200 with both, each with `appliances` and `choreCount`, in name order |
| R3 | `GET /api/households/:householdId/rooms/:roomId` returns one room | Given a stored room, when requested, then 200 with that room |
| R4 | `GET /api/households/:householdId/chores` returns the household's chores, sorted by `nextDueAt` ascending (never-due last), with timestamps as ISO 8601 strings | Given chores with different `nextDueAt`, when requested, then 200 in due order, dates as ISO strings |
| R5 | `?roomId=<id>` on the chores list keeps only that room's chores (`room.id`) | Given chores in two rooms, when `?roomId=a`, then only room a's chores are returned |
| R6 | `?due=overdue\|today\|upcoming` keeps chores whose `nextDueAt` is before today, within today, or after today, by calendar day in the household's `timezone` (DATA-9) | Given chores yesterday, today and tomorrow in a non-UTC zone, when each value is requested, then exactly the matching chore returns; near midnight local time the local day decides, not the UTC day |
| R7 | Unknown household, room, or malformed IDs answer 404 in the error format; an invalid `due` value answers 400 with `fields.due`; ID path segments are allow-listed before any read (SEC-9) | Given an unknown household id, when any route is called, then 404 `{ error }`; given `?due=soon`, then 400 with `fields.due`; given `%2F` in an id, then 404 and no read of another path |
| R8 | All routes live in a storage module (DATA-1) and a router mounted by `createApp`; no authentication, marked `TODO(TD-read-api-1)` | Given the app, when the storage store is replaced by a fake, then routes answer from it; `tech-debt.md` lists TD-read-api-1 for `auth-api` |

## Out of scope

- Authentication and membership checks (`auth-api`), a demo-household fallback or a demo seed command (`seed-data` fills data).
- Single-chore route, pagination, other chore filters or sorts (`chores-multi-sort`, `history-infinite-scroll`).
- Any write route, and maintaining `choreCount` (written by `rooms-write-api` / `chores-write-api`; this task only reads the stored field).
- Web app changes.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Real `:householdId` in the URL, no membership check | matches API-1 and the final routes; auth only adds middleware | open reads until `auth-api` | chosen |
| Hard-coded demo id fallback | works with no id | extra placeholder to remove, non-REST | rejected |
| `due` as `overdue\|today\|upcoming` | matches the badges of item 8 and the plan of item 16 | needs day boundaries in the household time zone | chosen |
| `dueBefore=<ISO>` | no server time-zone logic | pushes time-zone logic to every client | rejected |
| Stored `choreCount` | one read, follows DATA-3 | stays 0/absent until writers exist | chosen |
| Count computed at read time | always right | extra reads per request | rejected |
| Day boundaries with built-in `Intl.DateTimeFormat` | no new dependency | small helper to write and test | chosen |
| A date library (Luxon, date-fns-tz) | less custom code | new runtime dependency (budget) | rejected |

Sources (standard references consulted, not re-fetched in this session):

- https://firebase.google.com/docs/firestore/query-data/queries (where, orderBy; ordering excludes documents without the field)
- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat (time zone option)

## Constraints and assumptions

- Express 5, Firebase Admin SDK, `node:test` in the emulator; no new dependency.
- Firestore paths follow `docs/ARCHITECTURE.md`: `households/{id}`, `.../rooms/{id}`, `.../chores/{id}`; tests write fixtures through the Admin SDK.
- Ordering chores by `nextDueAt` in Firestore skips documents without that field; the storage module reads the chores and sorts in memory so that never-due chores come last (a household has tens of chores). `due` and `roomId` filters are applied after the read, so no composite index is needed.
- `nextDueAt` and `lastDoneAt` are Firestore Timestamps or `null`; the API returns ISO strings or `null` (DATA-2, API-8).
- "Today" is computed from the server clock, injectable in tests.

## Impact

- Code areas touched: new `api/src/db/households.js`, `api/src/routes/households.js`, a small day-boundary helper in `api/src/`, `api/src/app.js` (mount), tests.
- Blast radius: low: new read-only routes; existing routes unchanged.
- Increment budget: fits (about 200 lines of production code, 4–5 files, no new dependency).

## Follow-ups

- seed-data: demo households so these routes return data without hand-written fixtures.
- auth-api: replace the open reads with `authenticate` and `requireMember`.

## Open questions

- None
