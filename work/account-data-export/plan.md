---
task: account-data-export
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Export my data (API)

## Summary

A new read-only route `GET /api/me/export` in the existing `me` router answers the caller's own data as one JSON download: the profile and, for each household of the profile that still lists the caller, the household's name and time zone, the caller's role, the chores assigned to them, their completions, their monthly minutes and the invites they created. Three small read methods are added to the household and invite stores (DATA-1); every record goes through the stores' existing explicit picks (API-9), so no internal field and no other member's data leaves the API. Nothing is written.

## Context

- `api/src/routes/me.js`: `createMeRouter({ userStore, now })`, `GET`/`PUT`/`PATCH /`; `authenticate` runs before it (`app.js`).
- `api/src/db/users.js`: `getProfile(uid)` → `toProfile`, already without `createdAt`; reused unchanged.
- `api/src/db/households.js`: `getMemberHousehold(id, uid)` → `{ household, isMember }` or `null`; `household.members` holds every member's name, so the route must not pass it on. `listChores` (≤ `MAX_CHORES`, in memory, D28), private `toCompletionRecord` (drops `previous`, `applied`; keeps `photo` metadata) and `toChoreRecord`.
- `api/src/db/invites.js`: private `toInvite` drops `householdId` and `tokenHash`.
- `firestore.indexes.json`: composite index `completions` `by.uid` ASC + `doneAt` DESC (history-infinite-scroll), reused by the completions query.
- `docs/TECH_DEBT.md` TD-read-api-F1: chore records spread all stored fields; acceptable while chores have no internal fields.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/routes/me.js` | modify | `GET /export` and the private `householdEntry` helper |
| 2 | `api/src/db/households.js` | modify | `listMemberCompletions(householdId, uid)`, `listMemberMinutes(householdId, uid)` |
| 3 | `api/src/db/invites.js` | modify | `listInvitesByCreator(uid)` |
| 4 | `api/src/app.js` | modify | pass `householdStore` and `inviteStore` to `createMeRouter` |
| 5 | `api/test/me-export.test.js` | create | T1–T6 |

## Steps

### Step 1. Store reads (DATA-1, DATA-2)

In `createHouseholdStore`, next to `listCompletions`:

```javascript
// The member's own completions, newest first; served by the by.uid + doneAt composite index.
async listMemberCompletions(householdId, uid) {
  const { docs } = await household(householdId)
    .collection("completions")
    .where("by.uid", "==", uid)
    .orderBy("doneAt", "desc")
    .get();
  return docs.map((doc) => toCompletionRecord(doc.id, doc.data()));
},
// Only the member's entry of each month's minutes map: a FieldPath mask, so other members'
// minutes are never read (API-9); a month without the uid comes back empty and is dropped.
async listMemberMinutes(householdId, uid) {
  const { docs } = await household(householdId)
    .collection("stats")
    .select(new FieldPath("minutes", uid))
    .get();
  return docs
    .map((doc) => ({ month: doc.id, minutes: doc.data().minutes?.[uid] }))
    .filter(({ minutes }) => typeof minutes === "number");
},
```

Months come in document-ID order (`YYYY-MM`, oldest first); a stored 0 (after an undo) is kept, since it is the user's stored value.

In `createInviteStore`, after `listInvites`:

```javascript
// Every invite the user created, expired ones included (they are the user's data), newest first.
// One equality on a map field: served by the automatic single-field index.
async listInvitesByCreator(uid) {
  const { docs } = await invites().where("createdBy.uid", "==", uid).get();
  return docs
    .sort((a, b) => b.get("createdAt").toMillis() - a.get("createdAt").toMillis())
    .map((doc) => ({ householdId: doc.get("householdId"), ...toInvite(doc.id, doc.data()) }));
},
```

`householdId` is added only for grouping and removed by the route; `tokenHash` never leaves the store.

### Step 2. Wiring

`app.js`: `createMeRouter({ userStore, householdStore, inviteStore, now })`. The defaults already exist in `createApp`, so tests can inject stores (T4).

### Step 3. The route

In `me.js`, `router.get("/export", async (req, res) => { const { uid } = req.user; … })` before `return router`; the critical part of its body is below. The profile first; nothing else is read without it (R4). Then the household entries and the invites in parallel (JS-7). Household IDs keep the profile's order; skipped ones (`null`) are filtered out.

```javascript
const profile = await userStore.getProfile(uid);
if (!profile) {
  return res.status(404).json({ error: "Profile not found" });
}
const [entries, invites] = await Promise.all([
  Promise.all(profile.householdIds.map((id) => householdEntry(householdStore, id, uid))),
  inviteStore.listInvitesByCreator(uid),
]);
const exportedAt = now();
res.set("Cache-Control", "no-store"); // personal data: no browser or proxy copy
res.attachment(`household-cleaning-export-${dayKey(exportedAt, "UTC")}.json`);
```

The body is `{ exportedAt: exportedAt.toISOString(), profile, households }`, where `households` is `entries.filter(Boolean)`, each with `invites`: the invites whose `householdId` equals the entry's `id`, with `householdId` dropped.

Private helper below the router factory (JS-4). The membership check comes first, so a household that no longer lists the caller is never read further (R5):

```javascript
// One household's part of the export, or null when it is gone or no longer lists the caller.
// Explicit pick: the members map holds the other members' names (API-9).
async function householdEntry(householdStore, householdId, uid) {
  const found = await householdStore.getMemberHousehold(householdId, uid);
  if (!found?.isMember) {
    return null;
  }
  const { id, name, timezone, members } = found.household;
  const [chores, completions, minutes] = await Promise.all([
    householdStore.listChores(id),
    householdStore.listMemberCompletions(id, uid),
    householdStore.listMemberMinutes(id, uid),
  ]);
  const own = chores.filter((chore) => chore.assignee === uid);
  return { id, name, timezone, role: members[uid].role, chores: own, completions, minutes };
}
```

Chores are filtered in memory: `listChores` is bounded by `MAX_CHORES` (D28) and needs no new index. The file name has no uid or e-mail; `dayKey` is already imported in `me.js`. `res.attachment` sets `Content-Disposition: attachment; filename="…"`; `res.json` then sets `application/json; charset=utf-8`.

### Step 4. Tests, then the commands below.

## Interfaces and data

`GET /api/me/export` (after `authenticate`), no query or body.

| Status | When | Body |
| --- | --- | --- |
| 200 | the caller has a profile | the export below; headers `Content-Disposition: attachment; filename="household-cleaning-export-YYYY-MM-DD.json"`, `Cache-Control: no-store` |
| 401 | missing or invalid token | `{ error }` (existing `authenticate`) |
| 404 | no profile | `{ "error": "Profile not found" }` |

```json
{
  "exportedAt": "2026-12-09T10:00:00.000Z",
  "profile": { "id", "displayName", "email", "locale", "householdIds", "timeBudget?", "digestTime?", "away?" },
  "households": [{
    "id", "name", "timezone", "role",
    "chores": [/* chore records as GET .../chores, assignee = caller */],
    "completions": [/* completion records as GET .../completions, by.uid = caller, photo metadata only */],
    "minutes": [{ "month": "2026-12", "minutes": 30 }],
    "invites": [{ "id", "createdBy", "createdAt", "expiresAt" }]
  }]
}
```

No data model change, no configuration, no new dependency, no new index.

## Tests

New file `api/test/me-export.test.js` (TEST-1, TEST-2), own uids `export-a`, `export-b`, `export-c`, `export-none` and household IDs `export-home`, `export-other` (TEST-4). `before` creates the Auth users and writes the fixture with `set` (idempotent): profiles of A (`householdIds: ["export-home"]`, `timeBudget`, `digestTime`, `away` and a stored `createdAt`), B and C (`["export-missing", "export-other"]`); `export-home` with members A (owner) and B (member) and `memberIds`; chores assigned to A, to B and to the pool; a completion by A (with `previous`, `applied` and `photo` metadata) and one by B; `stats/2026-12` with `minutes: { "export-a": 30, "export-b": 20 }`; invites created by A and by B, each with a `tokenHash`, `createdAt` and `expiresAt`; completions with `doneAt` (the new sort and `orderBy` read them); `export-other` with member B only. B's display name is distinctive (`Bianca Exportescu`).

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/me-export.test.js` | A: 200, `Content-Disposition` starts with `attachment` and ends `.json"`, `Cache-Control: no-store`, `exportedAt` ISO, `profile.id` A with `householdIds`, `timeBudget`, `digestTime` and `away`, one household entry `export-home` with role `owner` | R1 | new |
| T2 | same | A's entry: chores = only A's (not the pool's or B's), completions = only A's with `photo` metadata, `minutes` = `[{ month: "2026-12", minutes: 30 }]`, invites = only A's; the raw body text contains neither `export-b` nor `Bianca` | R2 | new |
| T3 | same | the raw body text contains no `tokenHash`, `previous`, `applied`, `memberIds`; `profile` has no `createdAt` | R3 | new |
| T4 | same | `export-none` (Auth user, no profile) on a second app built with `householdStore: {}` and `inviteStore: {}`: 404 `Profile not found` (any other read would throw and answer 500) | R4 | new |
| T5 | same | C: 200 with `households: []` (one ID missing, one household that does not list C) | R5 | new |
| T6 | same | no `Authorization` header: 401 | R1 (security) | new |

Existing tests to run again: the whole API suite, in particular `me.test.js`, `history-api.test.js`, `invites-api.test.js` (the stores and `createMeRouter` signature change).

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint` (nothing reported). The web is untouched; its tests run only as the regression check of `AGENTS.md`.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | the export is complete for its scope; delete and UI are separate tasks | `account-delete-api`, `account-data-ui` |

## Size

- Production code: about 85 changed lines in 4 files (`me.js` ~45, `households.js` ~25, `invites.js` ~12, `app.js` ~2); new runtime dependencies: none
- Increment budget: fits

## Risks

- Unbounded reads: a member's completions and invites are read whole (accepted in the scope); a very active member gets a large but single answer. Mitigation: none now; pagination is out of scope.
- TD-read-api-F1: chore records spread every stored field; a future internal chore field would appear in the export. T3 guards today's internal fields only.
- Index: `listMemberCompletions` needs the deployed `by.uid` + `doneAt` composite index, which the emulator does not enforce (D116); it already exists in `firestore.indexes.json`. `createdBy.uid` equality and the unfiltered `stats` read use automatic indexes.
- Nested field mask: `select(new FieldPath("minutes", uid))` is checked only against the SDK signature (`select(...(string | FieldPath))`). If T2 shows it misbehave on the emulator, the fallback is to read the stats documents whole and pick `minutes[uid]` in the store (other members' minutes still never leave it).
- `members[uid].role` on a corrupt household (in `memberIds` but not in `members`) would throw 500; such data is never written by the API (`addMemberInTransaction` writes both), so no guard.
