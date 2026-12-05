---
task: appliances-write-api
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Appliances write API

## Summary

Three routes on `/api/households/:householdId/rooms/:roomId/appliances` let any member add a catalog appliance to a room (with its catalog chores, staggered among themselves), rename it (the chores' `appliance.name` copies change in the same transaction) and delete it (409 while it has chores, unless `?cascade=true`). An appliance is identified by its catalog type, one per room. Each storage function runs one transaction, reads first (DATA-5), rewrites the room's `appliances` array and recomputes `choreCount` from the chore query. `RoomView.vue` reads appliances only as `{ type, name }`.

## Context

- `api/src/db/households.js`: `createRoom` / `renameRoom` / `deleteRoom` are the pattern; `roomChores(householdId, roomId)` returns refs only (`.select()`); `toRoom` is the room pick.
- `api/src/catalog/build.js`: `buildChores(room, catalog, names)` gives the room-type chores and then each appliance's (`appliance: { type, name }`, ID `<roomId>--<choreKey>`); `scheduleChores` staggers a list among itself (D55); the comment on `buildNewRoom` (line 41) promises this task.
- `api/src/validation/rooms.js`: `parseCreateRoomBody(body, types)` (`type` allow-list, optional `name`, `locale`) and `parseRenameRoomBody(body)` (required `name`) already have the R7 shapes.
- `api/src/routes/households.js`: `router.param("roomId")` allow-lists the ID before any read; `NAMES`, `catalog` imported; 409 messages in `ROOM_CONFLICTS`.
- Catalog: 15 appliances, each with 1–2 chores of different `everyDays`, so every new appliance chore is due today (D55 offset 0).
- `web/src/views/RoomView.vue:39-46`: `applianceLabel` accepts a string or `{ type, name }` (TD-rooms-chores-views-2, -F1); `RoomView.spec.js` uses `appliances: ["fridge"]`.
- `docs/TECH_DEBT.md`: TD-rooms-write-api-F1 (`rooms-write.test.js:128`, hard-coded `choreCount: 4`) names this task.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/catalog/build.js` | modify | add `buildNewAppliance`; fix the stale comment on `buildNewRoom` |
| 2 | `api/src/validation/rooms.js` | modify | `parseAddApplianceBody`, `parseRenameApplianceBody` as aliases of the room parsers |
| 3 | `api/src/db/households.js` | modify | `roomChores(..., fields)`; `addAppliance`, `renameAppliance`, `deleteAppliance` |
| 4 | `api/src/routes/households.js` | modify | `router.param("type")`; POST, PATCH, DELETE appliance routes |
| 5 | `web/src/views/RoomView.vue` | modify | `{ type, name }` only; key by `type` |
| 6 | `api/test/appliances-write.test.js` | create | HTTP tests T1–T8 |
| 7 | `api/test/rooms-write.test.js` | modify | TD-rooms-write-api-F1: `choreCount` from the listed chores |
| 8 | `web/src/views/__tests__/RoomView.spec.js` | modify | fixture to `{ type, name }`; T9 |

## Steps

### Step 1. `build.js`: `buildNewAppliance`

Add, after `buildNewRoom`, a pure builder (JS-8: every date from `now`). It reuses `buildChores` on a one-appliance copy of the room and keeps only the appliance's chores, so the room-type chores are never rebuilt; `scheduleChores` then staggers only these (D55, R2).

```js
// An appliance of a catalog type for an existing room, with its catalog chores staggered among
// themselves only (D55). `room` is the stored { id, name, type }.
export function buildNewAppliance({ catalog, names, room, type, name, timezone, now }) {
  const appliance = { type, name: name ?? names.appliances[type] };
  const built = buildChores({ ...room, appliances: [appliance] }, catalog, names).filter(
    (chore) => chore.appliance !== null,
  );
  return {
    appliance,
    chores: scheduleChores(built, dayKey(now, timezone), timezone),
  };
}
```

Change the comment on `buildNewRoom` to: "A new room has no appliances; they are added one by one (`buildNewAppliance`)."

### Step 2. Validation

In `validation/rooms.js`, add with a comment "Same shapes as the room bodies (R7): `{ type, name?, locale? }` and `{ name }`":

```js
export const parseAddApplianceBody = parseCreateRoomBody; // (body, applianceTypes)
export const parseRenameApplianceBody = parseRenameRoomBody;
```

Update the file's header comment ("creating and renaming a room or an appliance"). No new parser logic; `checkName` trims and bounds 1–60, `checkLocale` allow-lists `ro`/`en`.

### Step 3. Storage

1. `roomChores(householdId, roomId, ...fields)` → `.select(...fields)`; existing callers pass nothing (refs only, unchanged).
2. Two private helpers shared by the three methods, defined inside `createHouseholdStore` next to `roomChores` (they use the closure-local `household` and `roomChores`), not at module level:

```js
// The room and its chores (each with its `appliance` copy), read first in a transaction (DATA-5).
async function readRoom(tx, householdId, roomId) {
  const roomRef = household(householdId).collection("rooms").doc(roomId);
  const snapshot = await tx.get(roomRef);
  if (!snapshot.exists) {
    return null;
  }
  const chores = (await tx.get(roomChores(householdId, roomId, "appliance"))).docs;
  return { roomRef, data: snapshot.data(), chores };
}
const ofType = (chores, type) => chores.filter((c) => c.get("appliance")?.type === type);
```

Selecting the whole `appliance` map (null or `{ type, name }`) avoids a nested field mask. "Has chores" is this query, never `choreCount` (KI-read-api-2, D59).

3. `addAppliance({ householdId, roomId, uid, type, build })`. Results: `{ missing: "room" }`, `{ conflict: "exists" }` or `{ room }`.

```js
return getDb(projectId).runTransaction(async (tx) => {
  const householdSnap = await tx.get(household(householdId)); // current time zone
  const found = householdSnap.exists && (await readRoom(tx, householdId, roomId));
  if (!found) return { missing: "room" };
  const profile = await readProfileInTransaction(tx, projectId, uid); // null: Romanian names
  const appliances = found.data.appliances ?? [];
  if (appliances.some((item) => item.type === type)) return { conflict: "exists" };
  const { appliance, chores } = build({
    room: { id: roomId, name: found.data.name, type: found.data.type },
    timezone: householdSnap.get("timezone"),
    profile,
  });
  // Only an orphan chore (its appliance already gone) can match: never overwrite it
  // (its lastDoneAt is history); count it once. No test (critique round 1).
  const existing = new Set(found.chores.map((doc) => doc.id));
  const added = chores.filter((chore) => !existing.has(chore.id));
  const changes = { appliances: [...appliances, appliance], choreCount: existing.size + added.length };
  tx.update(found.roomRef, changes);
  for (const { id, ...chore } of added) tx.set(household(householdId).collection("chores").doc(id), chore);
  return { room: toRoom(roomId, { ...found.data, ...changes }) };
});
```

(Written with braces per the lint rules; the snippet is compressed.)

4. `renameAppliance(householdId, roomId, type, name)`: `readRoom`; `null` → `{ missing: "room" }`; no appliance of `type` → `{ missing: "appliance" }`. Write `appliances` with that entry's `name` replaced (whole array, read-modify-write inside the transaction), `choreCount: found.chores.length`; `tx.update(chore.ref, { "appliance.name": name })` for each of `ofType(found.chores, type)` (DATA-8; completions untouched, D61). Return `{ room }`.
5. `deleteAppliance(householdId, roomId, type, { cascade })`: as rename for the two `missing` results; `matching = ofType(...)`; non-empty and `!cascade` → `{ conflict: "chores" }`; else delete each matching chore, update the room with `appliances` without that type and `choreCount: found.chores.length - matching.length`. Return `{ deleted: true }`.

### Step 4. Routes

1. Constants: `APPLIANCE_TYPES = catalog.appliances.map(({ id }) => id)`; `APPLIANCE_CONFLICTS = { exists: "The room already has this appliance", chores: "The appliance still has chores; delete them first or use ?cascade=true" }`; `NOT_FOUND = { room: "Room not found", appliance: "Appliance not found" }` (named like `ROOM_CONFLICTS` / `APPLIANCE_CONFLICTS`).
2. `router.param("type", …)`: 404 `Appliance not found` unless `APPLIANCE_TYPES.includes(type)`. Express runs param handlers in path order (householdId, roomId, type), so a non-catalog type answers 404 before body validation and before any store read (SEC-9). Order for `PATCH …/appliances/robot` with `{}`: 404.
3. `POST /:householdId/rooms/:roomId/appliances`: `parseAddApplianceBody(req.body, APPLIANCE_TYPES)` → 400 `Invalid appliance` with `fields`; `addAppliance` with `build: ({ room, timezone, profile }) => buildNewAppliance({ catalog, names: NAMES[locale ?? profile?.locale] ?? NAMES.ro, room, type, name, timezone, now: now() })`; `missing` → 404 `NOT_FOUND[...]`; `conflict` → 409; else 201, `Location` `/api/households/${householdId}/rooms/${roomId}/appliances/${type}`, body the room.
4. `PATCH …/appliances/:type`: `parseRenameApplianceBody` → 400; `renameAppliance` → 404 / 200 with the room.
5. `DELETE …/appliances/:type`: `cascade: req.query.cascade === "true"` (D59, same comment as the room route); 404 / 409 / 204.

### Step 5. `RoomView.vue`

`applianceLabel({ type, name })`: `name` if non-empty, else `t("catalog.appliances.<type>")` when `te` finds it, else `type`. Remove the "not fixed yet" comment; `:key="appliance.type"` (unique per room, R3). Closes TD-rooms-chores-views-2 and -F1.

### Step 6. Tests

Write `appliances-write.test.js` with the setup of `rooms-write.test.js` (own uids `appliances-api-*` and household IDs, TEST-4; `now: () => NOW`; seeded rooms `{ type: "kitchen", appliances: [...], choreCount }` and chores with an `appliance` copy). Fix TD-rooms-write-api-F1 in `rooms-write.test.js` T1: compare `choreCount` with the length of the `?roomId=` list. Change the `RoomView.spec.js` fixture (TEST-7: R9 changes the shape).

### Step 7. Note for task-doc-updates (no code in this phase)

DATA-8 asks that each entity's delete rule be in `docs/ARCHITECTURE.md`: record the appliance rule (409 while chores of that `appliance.type` exist in the room, unless exactly `?cascade=true`; "has chores" is the chore query, never `choreCount`), as a new decision row or an extension of D59.

## Interfaces and data

| Method and path (under `/api/households/:householdId/rooms/:roomId`) | Body | Responses |
| --- | --- | --- |
| `POST /appliances` | `{ type, name?, locale? }` | 201 room + `Location …/appliances/:type`; 400 `fields`; 401; 403; 404 household / room; 409 type already in the room |
| `PATCH /appliances/:type` | `{ name }` | 200 room; 400; 401; 403; 404 household / room / appliance |
| `DELETE /appliances/:type[?cascade=true]` | — | 204; 401; 403; 404; 409 has chores |

Room response: `{ id, name, type, appliances: [{ type, name }], choreCount }` (unchanged `toRoom`). No stored-shape change, no index, no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/appliances-write.test.js` | POST `{ type: "fridge", locale: "en" }` to a kitchen with one room chore: 201, `Location`, room ends with `{ type: "fridge", name: "Fridge" }`, `choreCount` = length of `?roomId=` list; fridge chores have IDs `<roomId>--<key>`, `appliance`, `room`, English titles, `lastDoneAt: null` | R1, R2 | new |
| T2 | same | a seeded 30-day room chore stays as it was; the new 30-day fridge chore is due today (staggered among the new chores only); given `name` "  Frigider mic " is trimmed; no `locale` → profile (ro) titles | R2, R7 | new |
| T3 | same | POST a fridge to a room that has one: 409, room and chores unchanged | R3 | new |
| T4 | same | PATCH renames: 200 room; fridge chores of this room show the new name; a room chore and a fridge chore of a second room keep theirs | R4 | new |
| T5 | same | DELETE an appliance with no chores, stored `choreCount` non-zero: 204, room no longer lists it, `choreCount` = remaining chores | R5 | new |
| T6 | same | DELETE with chores: `""`, `?cascade=yes`, repeated `cascade` → 409, nothing changes; `?cascade=true` → 204, fridge and its chores gone, room chore kept, `choreCount` = remaining, completions kept | R6 | new |
| T7 | same | 400 naming the field: POST `{ type: "robot" }`, `{ type: "fridge", name: "" }`, `{ type: "fridge", locale: "fr" }`, PATCH `{}`; nothing written | R7 | new |
| T8 | same | POST without token 401; outsider 403 and nothing written; unknown household 404; unknown room 404 (POST, PATCH, DELETE); PATCH/DELETE `/appliances/fridge` on a room without one 404; `/appliances/robot` 404 | R8 | new |
| T9 | `web/src/views/__tests__/RoomView.spec.js` | fixture `[{ type: "fridge", name: "" }, { type: "oven", name: "Old oven" }]`: chips show "Fridge" and "Old oven" (first test, fixture changed) | R9 | existing, changed |
| T10 | `api/test/rooms-write.test.js` | T1 compares `choreCount` with the listed chores (TD-rooms-write-api-F1) | — | existing, changed |

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint` (must report nothing); `npm --prefix web run build`.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

Closed: TD-rooms-chores-views-2, TD-rooms-chores-views-F1, TD-rooms-write-api-F1.

## Size

- Production code: about 160 changed lines in 5 files (`build.js` ~20, `validation/rooms.js` ~5, `db/households.js` ~85, `routes/households.js` ~45, `RoomView.vue` ~-5); new runtime dependencies: none
- Increment budget: fits

## Risks

- `Location` points to `…/appliances/:type`, which has no GET route (fixed by the scope): the room, which holds the appliance, is the body; no route added.
- A household deleted between `requireMember` and the transaction answers `Room not found` (404) on POST: acceptable, still a 404.
- `tx.update` on the whole `appliances` array: concurrent writes to the same room conflict and Firestore retries the transaction (DATA-5).
- Transaction size: an appliance adds ≤ 2 chores; a rename or cascade touches ≤ 2 chores per room plus the room; far below 500 writes.

## Changes since the previous version

Round 1 was approved with no required changes; v2 takes its four suggestions, at the user's request:

- S1: `readRoom` and `ofType` live inside `createHouseholdStore`, next to `roomChores` (Step 3.2).
- S2: the overwrite guard in `addAppliance` keeps a comment saying it only matters for an orphan appliance chore; no test for it (Step 3.3).
- S3: the 404 messages constant is `NOT_FOUND`, not `MISSING` (Step 4.1, 4.3).
- S4: the appliance delete rule goes into `docs/ARCHITECTURE.md` at task-doc-updates (Step 7).
