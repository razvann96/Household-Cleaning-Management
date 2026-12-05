---
task: households-write-api
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Create and edit households

## Summary

`POST /api/households` builds a household from a catalog template in one pure function (rooms, appliances, chores with staggered first due days, names in `ro` or `en`) and writes it, with the caller's profile link, in one transaction. `PATCH /api/households/:householdId` lets the owner rename the household or change its time zone; a zone change re-anchors the chores' dates in the same transaction. The seed's room and chore builders move to a Faker-free module shared by both, and the seed reads a new API copy of the catalog names, kept equal to the web files by a test.

## Context

- `api/src/seed/households.js`: `buildRooms`/`buildChores` exist (room IDs `kitchen`, `bedroom-2`; chore IDs `<roomId>--<catalogChoreId>`); the file imports `@faker-js/faker`, a dev dependency, so production code must not import it. `buildChores` calls Faker once per chore for `assignee`, before `withFixedRules`.
- `api/src/catalog/catalog.json`: `templates[].rooms[{ roomType, appliances }]` and `chores[]`; house template = 11 rooms, 85 chores; `everyDays` ∈ {1, 3, 7, 14, 30, 60, 90, 180}.
- `api/src/routes/households.js`: `router.param("householdId", requireMember)` gives 404/403 and `res.locals.household` (`members` is a map uid → `{ name, role }`).
- `api/src/db/users.js`: profile `{ locale, householdIds }`; `api/src/middleware/auth.js`: `req.user = { uid, email, name }`, nulls allowed.
- `api/src/dates.js`, `api/src/recurrence.js`: `dayKey`, `addDays`, `startOfDay`; `nextDueAt` is strictly after the day of `after`.
- `errorHandler` only emits `{ error }`, so 400 with `fields` and the 409s are answered by the route (as the existing `due` check does); TD-api-foundation-F1 stays open (nothing throws its own 4xx).
- Probe (Node 24): `Intl.DateTimeFormat` rejects `Mars/Base`, but accepts `+01:00` and `europe/bucharest`; `Intl.supportedValuesOf("timeZone")` lacks `UTC`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/catalog/build.js` | create | pure, Faker-free: `buildRooms`, `buildChores` (moved), `firstDueAt`, `buildNewHousehold` |
| 2 | `api/src/catalog/names/ro.json`, `en.json` | create | byte copies of `web/src/i18n/locales/catalog/{ro,en}.json` (data) |
| 3 | `api/src/validation/households.js` | create | `parseCreateBody`, `parsePatchBody`, `canonicalTimeZone` (pure, API-5, SEC-9) |
| 4 | `api/src/middleware/roles.js` | create | `requireRole(role)` (SEC-5) |
| 5 | `api/src/routes/households.js` | modify | `POST /`, `PATCH /:householdId` |
| 6 | `api/src/db/households.js` | modify | `createHousehold`, `updateHousehold` (transactions, DATA-5, DATA-6) |
| 7 | `api/src/db/users.js` | modify | transaction helpers on `users/{uid}`, so only this module touches that collection (DATA-1) |
| 8 | `api/src/seed/households.js` | modify | import the builders; assign assignees after; "deterministic" wording (TD-seed-data-F1) |
| 9 | `api/src/seed/demo.js` | modify | import `../catalog/names/ro.json` instead of the web file (R3) |
| 10 | `api/src/dates.js` | modify | one cached formatter per time zone (TD-seed-data-F2: `startOfDay` now runs on a request path) |

## Steps

### Step 0. Baseline of the demo output

Before any change, from `api/`, record the hash of the demo data (repeat in Step 3; the hashes must be equal):

```sh
node --input-type=module -e "import c from './src/catalog/catalog.json' with {type:'json'}; import ro from '../web/src/i18n/locales/catalog/ro.json' with {type:'json'}; import {generateDemoHouseholds as g} from './src/seed/households.js'; import {createHash} from 'node:crypto'; console.log(createHash('sha256').update(JSON.stringify(g({catalog:c,names:ro.catalog,now:new Date('2026-12-04T10:00:00Z')}))).digest('hex'))"
```

### Step 1. Names copy (R3)

Copy both web files unchanged to `api/src/catalog/names/`. In `demo.js`, import `../catalog/names/ro.json`. Add test T3.

### Step 2. `dates.js` cache (TD-seed-data-F2)

A module-level `Map` per formatter kind, keyed by time zone (`formatterFor(cache, timeZone, options)`), used by `dayKey` and `zoneOffset`. Behaviour unchanged (`dates.test.js` passes).

### Step 3. Shared builder

Move `buildRooms(template, names)` and `buildChores(room, catalog, names)` unchanged to `build.js`, except `assignee: null` (keep the key where it is). In `seed/households.js`, replace the old functions with:

```js
// Same Faker call order as before: one assignee per chore, before withFixedRules.
const built = rooms.flatMap((room) => buildChores(room, catalog, names));
const defaults = withFixedRules(
  built.map((chore) => ({ ...chore, assignee: faker.helpers.arrayElement([...memberIds, null]) })),
);
```

Change the header comment of `generateDemoHouseholds` from "Pure" to "Deterministic" (closes TD-seed-data-F1 by its second fix). Rerun the Step 0 command: same hash.

### Step 4. Staggered first due days (R4)

In `build.js`, `firstDueAt(recurrence, slot, today, timeZone)`:

```js
// Elastic: the k chores of one interval spread evenly over its whole first cycle (slot 0..k-1 → offset
// 0..everyDays-1), so rare jobs do not arrive in one wave; daily ones are all due today. Fixed: first
// occurrence from today on (nextDueAt is strictly after the day of `after`, so it starts from yesterday).
export function firstDueAt(recurrence, slot, groupSize, today, timeZone) {
  if (recurrence.type === "fixed") {
    return nextDueAt(recurrence, startOfDay(addDays(today, -1), timeZone), timeZone);
  }
  const offset = Math.floor((slot * recurrence.everyDays) / groupSize);
  return startOfDay(addDays(today, offset), timeZone);
}
```

`buildNewHousehold({ catalog, names, templateId, name, timezone, owner: { uid, name }, now })` → `{ household, rooms, chores }`: `today = dayKey(now, timezone)`; rooms from `buildRooms`; chores from `buildChores` in template order. Two passes over the elastic chores: first count each `everyDays` group (`groupSize`, a `Map`), then give each chore `lastDoneAt: null` and `nextDueAt: firstDueAt(..., slot, groupSize)`, where `slot` counts earlier chores of its group. For k ≤ `everyDays` the offsets are distinct; for k > `everyDays` they cover every day of the cycle. Rooms get `choreCount`; household `{ name, timezone, ownerId: uid, members: { [uid]: { name, role: "owner" } }, memberIds: [uid] }`. Pure (JS-8). The file's header comment says it must not import `@faker-js/faker` (a dev dependency), because production code imports it.

### Step 5. Validation (R5)

`api/src/validation/households.js`, each parser returns `{ value }` or `{ fields }`; reads `body ?? {}`, ignores unknown fields:

- `name`: string, `trim()`, 1–60 characters; the trimmed value is stored.
- `timezone`: `canonicalTimeZone(value)` → the canonical name or `null`:

```js
// IANA names only: DateTimeFormat also accepts offsets such as "+01:00", which the pattern refuses.
const ZONE_PATTERN = /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+){0,2}$/;
export function canonicalTimeZone(value) {
  if (typeof value !== "string" || value.length > 64 || !ZONE_PATTERN.test(value)) return null;
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions().timeZone;
  } catch {
    return null; // RangeError: unknown zone
  }
}
```

- `templateId`: one of the passed template IDs (`catalog.templates.map(({ id }) => id)`).
- `locale`: absent, `"ro"` or `"en"`.
- `parsePatchBody`: `name` and `timezone` optional, same checks; neither present → `fields: { name, timezone }` with "Give a name or a time zone".

### Step 6. Storage (R1, R6, R7, R8)

`users.js` exports two transaction helpers (DATA-1: only this module knows `users/{uid}`):

- `readProfileInTransaction(tx, projectId, uid)` → the profile data or `null`;
- `linkHouseholdInTransaction(tx, projectId, uid, householdId)` → `tx.update(ref, { householdIds: FieldValue.arrayUnion(householdId) })`.

`households.js`, `createHousehold({ uid, build })` — `build(profile)` is the pure builder bound by the route; it runs after the profile read because the default locale comes from the profile:

```js
const ref = getDb(projectId).collection("households").doc(); // auto-ID (matches ID_PATTERN)
const owned = getDb(projectId).collection("households").where("ownerId", "==", uid).select().limit(MAX_OWNED);
return getDb(projectId).runTransaction(async (tx) => {
  // All reads first. Both reads conflict with a parallel create by the same user (the profile is written).
  const profile = await readProfileInTransaction(tx, projectId, uid);
  if (!profile) return { conflict: "profile" };
  if ((await tx.get(owned)).size >= MAX_OWNED) return { conflict: "limit" };
  const { household, rooms, chores } = build(profile);
  tx.set(ref, household);
  rooms.forEach(({ id, ...room }) => tx.set(ref.collection("rooms").doc(id), room));
  chores.forEach(({ id, ...chore }) => tx.set(ref.collection("chores").doc(id), chore));
  linkHouseholdInTransaction(tx, projectId, uid, ref.id);
  return { household: toHousehold(ref.id, household) };
});
```

`MAX_OWNED = 10`. House template: 1 + 11 + 85 + 1 = 98 writes (limit 500). `Transaction.get` accepts a `Query` in the Admin SDK. `toHousehold` is the explicit pick already in `getMemberHousehold` (no `memberIds`, API-9), extracted.

`updateHousehold(householdId, changes)`: one transaction; reads the household (missing → `null`, DATA-6) and, only when `changes.timezone` differs from the stored one, the chores; then `tx.update(household, changes)` and, per chore, `tx.update` of only its non-null `nextDueAt`/`lastDoneAt`, each as `startOfDay(dayKey(timestamp.toDate(), oldZone), newZone)` (R8; the values read are Firestore Timestamps, which `Intl.DateTimeFormat.format` rejects); returns `toHousehold` of the merged data.

### Step 7. Routes (R1, R2, R5–R8)

`requireRole(role)` in `middleware/roles.js`: `res.locals.household.members?.[req.user.uid]?.role === role ? next() : 403 { error: "Only the household owner can do this" }`.

In `routes/households.js` (the JSON files imported at the top, `NAMES = { ro, en }` of `.catalog`):

- `POST /`: `parseCreateBody` → 400 `{ error: "Invalid household", fields }`; `createHousehold({ uid, build: (profile) => buildNewHousehold({ catalog, names: NAMES[locale ?? profile.locale] ?? NAMES.ro, ..., owner: { uid, name: req.user.name ?? req.user.email }, now: now() }) })`; `conflict: "profile"` → 409 "Create your profile first (PUT /api/me)"; `"limit"` → 409 "You already own 10 households"; else 201 with `Location: /api/households/<id>` and the household.
- `PATCH /:householdId`, `requireRole("owner")`, then `parsePatchBody` → 400; `updateHousehold` → `null` → 404, else 200. Answer order: 401 (`authenticate`), 404/403 (`requireMember`), 403 (`requireRole`), 400. `POST /` has no `:householdId`, so `requireMember` does not run for it; `app.js` is unchanged.

## Interfaces and data

| Method, path | Body | Responses |
| --- | --- | --- |
| `POST /api/households` | `{ name, timezone, templateId, locale? }` | 201 + `Location`, `{ id, name, timezone, ownerId, members }`; 400 `{ error, fields }`; 401; 409 (no profile, 10 owned) |
| `PATCH /api/households/:householdId` | `{ name?, timezone? }` | 200 household; 400; 401; 403 (not a member, not the owner); 404 |

Data: households written as in the data model; `members[uid] = { name: token name or e-mail, role: "owner" }`; chores `assignee: null`, `lastDoneAt: null`; rooms `choreCount` stored. No new dependency. Decisions for task-doc-updates: the API builds from `catalog.json` (the source the Firestore catalog is written from; no read, no seeded catalog needed) instead of `catalogTemplates`; the API names copy (extends D26, D40); 409s returned as results, not thrown; the owned count from an `ownerId` query (membership ≠ ownership).

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/households-write.test.js` | POST house → 201, `Location`, body equals `GET`; 11 rooms incl. `bedroom-2`, 85 chores with `assignee`/`lastDoneAt` null, `choreCount` sums to 85; `GET /api/me` lists the ID | R1 | new |
| T2 | same | studio with `locale: "en"` → `Kitchen` and an English title; without `locale` (profile `ro`) → `Bucătărie` | R2 | new |
| T3 | `api/test/catalog-source.test.js` | the API names files deep-equal the web files, both locales | R3 | new test, existing file |
| T4 | `api/test/catalog-build.test.js` | house, fixed `now`: every `nextDueAt` is a local midnight in `[today, today + everyDays − 1]`; daily ones today; per `everyDays` group of k chores, `min(k, everyDays)` distinct days; the 90-day group's latest due day is at least 45 days from today (spread, C1); same output twice; `firstDueAt` of a fixed weekly rule falls in the next 7 days | R4 | new |
| T5 | `households-write.test.js` | blank name, `Mars/Base`, `+01:00`, unknown template, `locale: "fr"` → 400 naming the field; the caller's `householdIds` unchanged | R5 | new |
| T6 | same | no profile → 409 and no household with that `ownerId`; 10 owned (written directly) → 11th 409 | R6 | new |
| T7 | same | PATCH by owner (name) → 200; member not owner → 403; no token → 401; unknown ID → 404; `{}` → 400 | R7 | new |
| T8 | same | chore due `startOfDay("2026-12-10", "Europe/Bucharest")`; zone → `America/New_York`; `GET .../chores` gives `startOfDay("2026-12-10", "America/New_York")` | R8 | new |

The test file uses file-unique uids, real Auth emulator tokens (`helpers/auth.js`, D45) and `now` injected into `createApp`. Existing: `seed-generate`, `seed-demo`, `dates`, `recurrence`, `households`, `me`, `catalog-source` run unchanged.

Commands: `npm --prefix api test`, `npm --prefix api run lint` (no web change, so web commands are not needed). No-test check: the Step 0 hash before and after Step 3 is equal (demo output unchanged, R3).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

Debt: TD-seed-data-F1 and TD-seed-data-F2 resolved here; TD-auth-api-F1 moves to `household-invites` (scope); TD-api-foundation-F1 stays open (no thrown 4xx); KI-read-api-2 partly closed (created households store `choreCount`).

## Size

- Production code: about 310 added and 50 removed lines (about 45 of them the move from `seed/households.js`) in 9 code files plus 2 data files; new runtime dependencies: none
- Increment budget: fits, at the limit

## Risks

- Faker sequence changes in the refactor: the Step 0 hash and the unchanged `seed-generate` tests catch it.
- Transaction contention or the 500-write limit: one profile per user serializes parallel creates; 98 writes for the largest template, 86 for a re-anchor.
- `resolvedOptions().timeZone` may differ in form from the input (`europe/bucharest` → `Europe/Bucharest`): the stored zone is the same zone, and the response shows the stored form.

## Changes since the previous version

- C1: Step 4's offset `floor(slot × everyDays / groupSize)` spreads each interval group over its whole first cycle (house: the 90-day chores over days 0–82, not 0–11); `buildNewHousehold` counts the groups first; T4 asserts the spread.
- Suggestions: Step 6 converts Timestamps with `.toDate()` before `dayKey`; `build.js` has a header comment that forbids importing Faker.
