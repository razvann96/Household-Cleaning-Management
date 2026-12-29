---
task: onboarding-exclusions
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Leave rooms, appliances and chores out when creating a household

## Summary

`POST /api/households` gets an optional `exclude` object. Its shape is parsed in `validation/households.js`; its IDs are checked against the chosen template's own IDs (rooms, appliances, chores) before any write. The pure `buildNewHousehold` then filters rooms, appliances and chores. Without `exclude` nothing changes. No web change, no new field, no dependency.

## Context

- `api/src/catalog/build.js`: `buildRooms(template, names)` gives room IDs and appliances; `buildChores(room, catalog, names)` gives chore IDs `<roomId>--<choreKey>`; `buildNewHousehold` computes `choreCount` from the built chores, so filtering before `scheduleChores` keeps R5 true and the stagger deterministic.
- `api/src/validation/households.js`: `parseCreateBody(body, templateIds)` with `collect`; hand validation (SEC-9, API-5).
- `api/src/routes/households.js` (`router.post("/")`): parses before any read, passes `input` to `buildNewHousehold` inside the transaction.
- Chore IDs do not depend on the locale (names do, IDs do not), so the check can use any names map.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/catalog/build.js` | modify | `templateIds(template, catalog, names)` (the IDs a template has); `buildNewHousehold` takes `exclude` and filters |
| 2 | `api/src/validation/households.js` | modify | `parseCreateBody` parses and checks `exclude` |
| 3 | `api/src/routes/households.js` | modify | pass the template's ID index to the parser and `exclude` to the build |
| 4 | `api/test/households-write.test.js` | modify | API tests T2-T4 |
| 5 | `api/test/catalog-build.test.js` | modify | unit test T1 of the filter |

## Steps

### Step 1. `build.js`: the IDs of a template and the filter

`templateIds` returns `{ rooms: Set, appliances: Set("<roomId>/<type>"), chores: Set }` from `buildRooms` and `buildChores`. In `buildNewHousehold`, add a parameter `exclude = {}` and filter before scheduling; the template lookup and `buildRooms` stay as they are.

```js
const { rooms: noRooms = [], appliances: noAppliances = [], chores: noChores = [] } = exclude;
const dropped = new Set([...noChores]);
const rooms = buildRooms(template, names)
  .filter((room) => !noRooms.includes(room.id))
  .map((room) => ({
    ...room,
    appliances: room.appliances.filter(
      ({ type }) => !noAppliances.some((a) => a.roomId === room.id && a.type === type),
    ),
  }));
const chores = scheduleChores(
  rooms.flatMap((room) => buildChores(room, catalog, names)).filter(({ id }) => !dropped.has(id)),
  ...
```

`buildChores` already derives appliance chores from `room.appliances`, so an excluded room or appliance drops its chores without extra code; only `exclude.chores` needs the explicit filter (R2, R3, R4). Redundant entries are simply never matched (cascade, R4). `choreCount` is already computed from `chores` (R5).

### Step 2. `validation/households.js`: parse `exclude`

`parseCreateBody(body, templateIds, indexOf)`: `indexOf(templateId)` returns the Step 1 index of the template, called only when `templateId` is valid. Add `checkExclude(value, index)`:

- `undefined` → `{ value: undefined }` (R7). Not a plain object (null, array, string) → error.
- Allowed keys `rooms`, `appliances`, `chores`; each, when present, an array; unknown keys ignored like other unknown fields. Total entries over all arrays ≤ 200 (`MAX_EXCLUDED`), checked first so a huge body is not walked (SEC-9).
- `rooms` and `chores`: strings of at most 100 characters, each in `index.rooms` / `index.chores`. `appliances`: objects with string `roomId` and `type`, `"${roomId}/${type}"` in `index.appliances`.
- Not every room excluded: `index.rooms` minus the excluded rooms must not be empty.
- One message for the field: `fields.exclude`, for example `Unknown room "attic"` (the first problem found, the value truncated to 100 characters).
- On success the value is `{ rooms, appliances, chores }` with missing arrays as `[]`.

`parseCreateBody` adds `exclude: …` to `collect`. When `templateId` is invalid, skip `exclude` with a no-op check (`templateId` already reports a 400, no index exists).

### Step 3. Route

```js
const parsed = parseCreateBody(req.body, TEMPLATE_IDS, (id) =>
  templateIds(catalog.templates.find((t) => t.id === id), catalog, NAMES.ro));
...
buildNewHousehold({ ...input, catalog, names: ..., owner: ..., now: now() })
```

`input` already carries `exclude` when given. The 400 path is unchanged, so nothing is written (API-5).

## Interfaces and data

`POST /api/households`, body as before plus optional

```json
{ "exclude": { "rooms": ["bedroom-2"], "appliances": [{ "roomId": "kitchen", "type": "fridge" }], "chores": ["kitchen--<key>"] } }
```

Responses: 201 as before; 400 `{ error: "Invalid household", fields: { exclude: "<message>" } }`. No stored-data change, no configuration, no dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/catalog-build.test.js` | `buildNewHousehold` with excluded room, appliance and chore: rooms, appliances and chores dropped as described, siblings stay, every `choreCount` equals its chores, first due days inside `[today, today + everyDays − 1]`; a chore under an excluded room is accepted | R2, R3, R4, R5 | new |
| T2 | `api/test/households-write.test.js` | house with `exclude.rooms: ["bedroom-2"]`: 201, 10 rooms without it, `choreCount` sums equal the chores listed | R1, R5 | new |
| T3 | `api/test/households-write.test.js` | 400 `fields.exclude`, `householdIds` unchanged, for: unknown room, appliance type the room lacks, malformed `exclude` (string; `rooms` not an array; non-string entry), over 200 entries, every room excluded | R6 | new |
| T4 | `api/test/households-write.test.js` | existing create tests pass unchanged; empty arrays give the whole template | R7 | existing + one assertion |

Commands: `npm --prefix api test` (inside the emulators) and `npm --prefix api run lint`; the web commands are not affected, so `npm --prefix web run test:unit -- --run` need not rerun.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | the field is complete for the API; the web does not send it yet | `onboarding-tick-list` (follow-up, not a placeholder) |

## Size

- Production code: about 80 changed lines in 3 files; new runtime dependencies: none
- Increment budget: fits

## Risks

- Validating against the ro names map: chore IDs come from `catalog.chores[].id`, not from the names, so the locale does not matter; T3 would show a mismatch.
- A template whose rooms repeat a type (`bedroom-2`): IDs come from the same `buildRooms`, so they agree with what is built.
- Appliance entries with a non-object or missing keys: rejected in `checkExclude` before the lookup, so no exception becomes a 500.
