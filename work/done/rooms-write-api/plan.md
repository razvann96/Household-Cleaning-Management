---
task: rooms-write-api
artifact: plan
version: 3               # +1 for every revision
scope_version: 1
answers_critique_round: 2   # the critique round this version answers; 0 for the first version
---

# Plan: Rooms write API

## Summary

Three routes on `/api/households/:householdId/rooms` let any member add a room (with its room type's default catalog chores), rename it (the chores' `room.name` copies change in the same transaction) and delete it (409 while it has chores, unless `?cascade=true`). Each route validates first, then calls one storage function that runs one transaction, reads first (DATA-5). `build.js` gets a `buildNewRoom` that reuses `buildChores` and the D55 staggering, extracted from `buildNewHousehold`.

## Context

- `api/src/routes/households.js`: `requireMember` as `router.param("householdId")`; the GET room route checks `ID_PATTERN` inline; `NAMES`, `catalog` already imported; TD-households-write-api-F2 sits in the POST handler.
- `api/src/db/households.js`: `createHousehold` is the pattern (auto-ID ref, reads, `build` callback, writes, `{ conflict }` result); `toRoom` is the room pick.
- `api/src/catalog/build.js`: `buildChores(room, catalog, names)` already gives a room's chores with `room: { id, name }`; the staggering loop is inline in `buildNewHousehold`.
- `api/src/validation/households.js`: private `checkName`, `collect`, `LOCALES`.
- `api/src/db/users.js`: `readProfileInTransaction` (null without a profile).
- `docs/standards/data.md` DATA-8: rename updates copies; delete with references is 409 or cascade, recorded in `docs/ARCHITECTURE.md` (task-doc-updates).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/catalog/build.js` | modify | extract `scheduleChores`; add `buildNewRoom` |
| 2 | `api/src/validation/households.js` | modify | export `checkName`, `collect`, new `checkLocale` (reused by rooms) |
| 3 | `api/src/validation/rooms.js` | create | `parseCreateRoomBody(body, roomTypes)`, `parseRenameRoomBody(body)` |
| 4 | `api/src/db/households.js` | modify | `MAX_ROOMS`; `createRoom`, `renameRoom`, `deleteRoom` |
| 5 | `api/src/routes/households.js` | modify | `router.param("roomId")`; POST, PATCH, DELETE room routes; fix TD-households-write-api-F2 |
| 6 | `api/test/rooms-write.test.js` | create | HTTP tests T1–T8 |

## Steps

### Step 1. `build.js`: `scheduleChores` and `buildNewRoom`

Move the group-size and slot loops of `buildNewHousehold` unchanged into `export function scheduleChores(built, today, timeZone)` → the chores with `lastDoneAt: null` and `nextDueAt` from `firstDueAt`. `buildNewHousehold` calls it (same output; `catalog-build.test.js` proves it). Then:

```js
// A room of a catalog type, with its default chores staggered among themselves only (D55).
// Appliances come with appliances-write-api, so a new room has none and only room-type chores.
export function buildNewRoom({ catalog, names, roomId, type, name, timezone, now }) {
  const room = { id: roomId, name: name ?? names.roomTypes[type], type, appliances: [] };
  const chores = scheduleChores(
    buildChores(room, catalog, names),
    dayKey(now, timezone),
    timezone,
  );
  return { room: { ...room, choreCount: chores.length }, chores };
}
```

### Step 2. Validation

In `validation/households.js`, export `checkName` and `collect`; extract the inline locale check of `parseCreateBody` into exported `checkLocale(locale)` (`undefined` → `{ value: undefined }`, which `collect` skips; else the `LOCALES` allow-list) and use it there. Create `validation/rooms.js`:

- `parseCreateRoomBody(body, roomTypes)`: `type` must be in `roomTypes` (`Must be one of …`); `name` optional (`undefined` → no field, else `checkName`); `locale` via `checkLocale`. Returns `collect(...)`.
- `parseRenameRoomBody(body)`: `name` required, `checkName(name)`. Unknown fields (`type`, `appliances`…) are dropped (API-5).

### Step 3. Storage: `createRoom`

```js
// One transaction (DATA-5): the household (current time zone; a parallel time zone change conflicts),
// the profile (default names), the room cap; then the room and its chores. Returns null (no household),
// { conflict: "limit" } or { room }.
async createRoom({ householdId, uid, build }) {
  const db = getDb(projectId);
  const ref = household(householdId);
  const roomRef = ref.collection("rooms").doc(); // auto-ID: 20 characters, matches ID_PATTERN
  const rooms = ref.collection("rooms").select().limit(MAX_ROOMS);
  return db.runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) return null;
    const profile = await readProfileInTransaction(tx, projectId, uid);
    if ((await tx.get(rooms)).size >= MAX_ROOMS) return { conflict: "limit" };
    const { room: { id, ...room }, chores } = build({
      roomId: roomRef.id, timezone: snapshot.get("timezone"), profile,
    });
    tx.set(roomRef, room);
    for (const { id: choreId, ...chore } of chores) tx.set(ref.collection("chores").doc(choreId), chore);
    return { room: toRoom(id, room) };
  });
}
```

`MAX_ROOMS = 30`, exported. Writing a room needs no profile: without one, `profile` is `null` and the names fall back to Romanian.

### Step 4. Storage: `renameRoom` and `deleteRoom`

A private `roomChores(householdId, roomId)` = `household(id).collection("chores").where("room.id", "==", roomId)` (single-field index on the map field, automatic).

- `toRoom(snapshot)` becomes `toRoom(id, data)`, like `toHousehold`; `listRooms` maps `(doc) => toRoom(doc.id, doc.data())`, `getRoom` and `createRoom` call it the same way.
- `renameRoom(householdId, roomId, name)`: transaction; `tx.get(roomRef)` → `null` if missing; `tx.get(roomChores(...).select())`; `tx.update(roomRef, { name })`; `tx.update(chore.ref, { "room.name": name })` for each (DATA-8). Completions are not touched (scope decision). Returns `toRoom(roomId, { ...snapshot.data(), name })`.
- `deleteRoom(householdId, roomId, { cascade })`: transaction; room missing → `null`; chores by `tx.get(roomChores(...).select())` (only the refs are needed), never `choreCount` (KI-read-api-2); chores and no `cascade` → `{ conflict: "chores" }`; else `tx.delete` every chore, then the room → `{ deleted: true }`. Completions stay (history).

### Step 5. Routes

- A new `ROOM_CONFLICTS` map next to `CONFLICTS`, which stays for households only (its `limit` is the owned-households cap): `limit` → `` `A household has at most ${MAX_ROOMS} rooms` `` (`MAX_ROOMS` imported with `MAX_OWNED`, so the number lives in one place), `chores` → `"The room still has chores; delete them first or use ?cascade=true"`; the keys match the storage results `{ conflict: "limit" }` and `{ conflict: "chores" }`.
- `router.param("roomId", …)`: 404 `Room not found` unless `ID_PATTERN.test(roomId)` (SEC-9). It runs after the `householdId` handler (Express runs param handlers in path order), so 401 → 404/403 household → 404 room. Drop the inline check from the GET room route.
- `POST /:householdId/rooms`: `parseCreateRoomBody(req.body, ROOM_TYPES)` (`ROOM_TYPES = catalog.roomTypes.map(({ id }) => id)`) → 400 `Invalid room` with `fields`; `createRoom` with `build: ({ roomId, timezone, profile }) => buildNewRoom({ catalog, names: NAMES[locale ?? profile?.locale] ?? NAMES.ro, roomId, type, name, timezone, now: now() })`; `null` → 404 household; `{ conflict }` → 409 `ROOM_CONFLICTS[result.conflict]`; else 201, `Location: /api/households/<hid>/rooms/<roomId>`, the room.
- `PATCH /:householdId/rooms/:roomId`: `parseRenameRoomBody` → 400; `renameRoom` → `null` → 404; else 200 with the room.
- `DELETE /:householdId/rooms/:roomId`: `deleteRoom(..., { cascade: req.query.cascade === "true" })`; any other value (or a repeated parameter, an array) means no cascade, the safe side; `null` → 404; `{ conflict }` → 409 `ROOM_CONFLICTS[result.conflict]`; else `res.status(204).end()`.
- No `requireRole`: any member writes (scope).
- TD-households-write-api-F2: in `POST /`, destructure `const { uid, name: userName, email } = req.user`.

### Step 6. Tests and checks

Write `api/test/rooms-write.test.js` (T1–T8), run test and lint.

## Interfaces and data

| Method and path | Request | Responses |
| --- | --- | --- |
| `POST /api/households/:householdId/rooms` | `{ type, name?, locale? }` | 201 + `Location` + `{ id, name, type, appliances: [], choreCount }`; 400 `fields`; 401; 403; 404; 409 (30 rooms) |
| `PATCH /api/households/:householdId/rooms/:roomId` | `{ name }` | 200 + room; 400 `fields`; 401; 403; 404 |
| `DELETE /api/households/:householdId/rooms/:roomId[?cascade=true]` | — | 204; 401; 403; 404; 409 (has chores, and `cascade` is not exactly `true`) |

Data model unchanged: new rooms have auto-IDs, chore IDs `<roomId>--<choreKey>`. Decisions for task-doc-updates: room delete = 409 or opt-in cascade (DATA-8 choice), completions keep their room copy on rename and delete, `MAX_ROOMS` = 30. No new dependency or configuration.

## Tests

New file `api/test/rooms-write.test.js`: its own uids (`rooms-api-owner`, `rooms-api-member`, `rooms-api-outsider`), Auth emulator users from `createTestUser`, profiles from `PUT /api/me` in `before` (locale `ro`, the only value today), and households seeded with `set` (TEST-4); `call` reads the body with `text()` so 204 works. `NOW` fixed through `createApp({ now })`, household zone `Europe/Bucharest`.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `rooms-write.test.js` | the member (role `member`) posts `{ type: "kitchen", locale: "en" }`: 201, `Location`, `name: "Kitchen"`, `appliances: []`, `choreCount` = chores of `?roomId=`; those are exactly the catalog's kitchen chore keys, with `room: { id, name: "Kitchen" }`, English titles, `lastDoneAt: null` | R1, R2, R8 | new |
| T2 | `rooms-write.test.js` | `{ type: "bathroom", name: "  Baia mare " }` without `locale`, in a household that already has a bathroom: name `Baia mare`, Romanian titles (profile locale); staggering within the new room only: the two 3-day chores due on today and today + 1, the three 7-day chores on today, + 2 and + 4 (bathroom groups: k = 2 of 3 days, k = 3 of 7 days) | R1, R2, R6 | new |
| T3 | `rooms-write.test.js` | 400 naming the fields: POST `{ type: "garage" }`, `{ type: "kitchen", name: "" }`, `{ type: "kitchen", locale: "fr" }`; PATCH `{}`; the room count is unchanged | R6 | new |
| T4 | `rooms-write.test.js` | a household seeded with 30 rooms: POST answers 409 and it still has 30 rooms and no new chores | R7 | new |
| T5 | `rooms-write.test.js` | POST without a token 401, by an outsider 403 (nothing written), unknown household 404; PATCH and DELETE with an unknown `roomId` and a malformed one (`a.b`) 404 | R8 | new |
| T6 | `rooms-write.test.js` | PATCH renames: 200 with the room, every chore of the room shows the new `room.name`, a chore of another room keeps its copy | R3 | new |
| T7 | `rooms-write.test.js` | DELETE of a room seeded with no chores but a stale `choreCount: 3`: 204, GET of the room 404 | R4 | new |
| T8 | `rooms-write.test.js` | DELETE of a room with chores: 409, room and chores unchanged; `?cascade=true`: 204, room and its chores gone, a seeded completion with that room remains | R5 | new |
| — | `catalog-build.test.js`, `households-write.test.js`, `households.test.js` | `buildNewHousehold` still staggers first due days (`catalog-build.test.js:24`) after the extraction; the GET room route still answers 404 for `a%2Fb` (`households.test.js:209`) after its check moves to `router.param` | — | existing |

Commands: `npm --prefix api test`, `npm --prefix api run lint` (the web part is untouched; its suite need not rerun).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | appliances routes are a separate follow-up; rooms work without them | — |

TD-households-write-api-F2 is fixed (Step 5). TD-rooms-chores-views-2 and -F1 move to `appliances-write-api` (task-doc-updates).

## Size

- Production code: about 235 changed lines in 5 files (`build.js` ~25, validation ~45, `db/households.js` ~90 with the `toRoom` change, `routes/households.js` ~70); new runtime dependencies: none
- Increment budget: fits

## Risks

- Two parallel POSTs at 29 rooms: the rooms query is read inside the transaction, so Firestore's serializable transactions (scope sources) should make one of them retry; no shared document is written, so this rests on query conflicts alone. At worst the household gets 31 rooms, still far below the 500-write limit the cap protects.
- Param handler order (`roomId` before `householdId` would leak 404 before 403): Express runs them in path order; T5 checks an outsider gets 403 on POST and the route order is unchanged.
- A member without a profile (`profile` null): names fall back to Romanian (`profile?.locale`), no 409, since writing rooms does not need a profile.
- `scheduleChores` extraction changes `buildNewHousehold`: the existing build and write tests cover its output.

## Changes since the previous version

| Change | Section | Source |
| --- | --- | --- |
| The 409 message is built from `MAX_ROOMS` | Step 5 | critique round 1, suggestion 1 (user request) |
| The delete's chore query uses `.select()`, like the rename's | Step 4 | critique round 1, suggestion 2 (user request) |
| The two room 409 messages live in a separate `ROOM_CONFLICTS` map; `CONFLICTS` stays for households | Step 5 | critique round 2, suggestion 1 (user request) |
