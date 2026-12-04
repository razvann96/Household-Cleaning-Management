---
task: chore-catalog-api
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Chore catalog in Firestore with read-only catalog routes

## Summary

A JSON source file holds the MVP chore library. A catalog storage module writes it to five root collections, with each template stored as one document that holds its whole room → appliance → chore tree, and reads it back. A `seed:catalog` command calls the write function. A public router serves `GET /api/catalog/...`. Two locale files give every key a Romanian and an English name. No new dependency.

## Context

- `api/src/db/firestore.js`: `getDb(projectId)` is lazy and caches one client per process; it throws without a project ID, so a store built from `createApp({})` fails per request and gives a 500 (R7, as in `health-ready.test.js`).
- `api/src/app.js`: `createApp({ firebaseProjectId, … })` binds the project ID into what needs the database. Express 5 forwards rejected async handlers to `errorHandler`, which answers 500 `Internal server error` (D9).
- `api/src/middleware/errors.js`: TD-api-foundation-F1 stays open, because this plan sends its 404 directly instead of throwing a 4xx error.
- `api/package.json`: `dev` uses `node --env-file=.env`, and `api/.env.example` points at the emulator; the seed command reuses both.
- `web/src/i18n/__tests__/locales.spec.js` already checks, for every `locales/<feature>/` folder, one top-level key named after the folder and the same keys in `ro` and `en`. The new catalog folder is covered without changes.
- Checked with one-line commands: vue-i18n resolves hyphenated keys (`catalog.chores.kitchen-wipe-counters`); `import … with { type: "json" }` works on Node 24 without a warning; the Firestore emulator in `singleProjectMode` accepts a second `demo-` project ID.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/catalog/catalog.json` | create | the library (data, outside the budget) |
| 2 | `api/src/catalog/templates.js` | create | pure `buildTemplateDocument(catalog, template)` (JS-8) |
| 3 | `api/src/db/catalog.js` | create | storage: `createCatalogStore(projectId)` with `write`, `listItems`, `listTemplateSummaries`, `getTemplate` (DATA-1, DATA-2) |
| 4 | `api/src/routes/catalog.js` | create | `createCatalogRouter({ catalogStore })` and `CATALOG_KEY_PATTERN` |
| 5 | `api/src/catalog/seed.js` | create | command-line entry: configuration, write, log, `closeDb` |
| 6 | `api/src/app.js` | modify | mount the router on `/api/catalog` |
| 7 | `api/package.json` | modify | `"seed:catalog": "node --env-file=.env src/catalog/seed.js"` |
| 8 | `web/src/i18n/locales/catalog/ro.json`, `en.json` | create | names for every key (data) |
| 9 | `api/test/catalog-source.test.js`, `catalog.test.js`, `catalog-empty.test.js` | create | tests T1–T8 |

## Steps

### Step 1. Catalog source (`catalog.json`)

Top level: `{ "roomTypes": [], "appliances": [], "actions": [], "chores": [], "templates": [] }`. Every item has an `id`, the stable key in kebab-case (`CATALOG_KEY_PATTERN`). Room types, appliances and actions have only `id`. Chore: `{ id, roomType | appliance (exactly one), action, recurrence: { type: "elastic", everyDays }, minutes, effort, importance, notify }`. Template: `{ id, rooms: [{ roomType, appliances: [<appliance id>] }] }`; a room type may repeat, for example two bedrooms.

- Room types (9): `kitchen`, `bathroom`, `bedroom`, `living-room`, `hallway`, `balcony`, `office`, `kids-room`, `pantry`.
- Appliances (15): `fridge`, `freezer`, `oven`, `stove`, `hood`, `microwave`, `washing-machine`, `dishwasher`, `coffee-machine`, `kettle`, `air-conditioner`, `radiators`, `windows`, `curtains`, `mattress`.
- Actions (10): `vacuum`, `mop`, `dust`, `wipe`, `disinfect`, `clean-windows`, `defrost`, `descale`, `change-filters`, `wash-textiles`.
- Chores (54). Chore ID = `<room type or appliance>-<suffix>`. Each entry below reads suffix action/everyDays/minutes/effort/importance:

| Target | Chores |
| --- | --- |
| kitchen | wipe-counters wipe/1/5/1/3; disinfect-sink disinfect/3/5/1/3; mop-floor mop/7/15/2/2; wipe-cabinets wipe/30/20/2/1 |
| bathroom | disinfect-toilet disinfect/3/10/2/3; wipe-sink wipe/3/5/1/3; disinfect-shower disinfect/7/20/3/3; mop-floor mop/7/10/1/2; wash-towels wash-textiles/7/10/1/3; descale-shower-head descale/90/15/1/1 |
| bedroom | wash-bedding wash-textiles/7/15/2/3; vacuum vacuum/7/10/1/2; dust dust/7/10/1/2; mop-floor mop/14/10/1/1 |
| living-room | vacuum vacuum/7/15/2/2; dust dust/7/10/1/2; mop-floor mop/14/15/2/1; wash-throws wash-textiles/30/10/1/1 |
| hallway | vacuum vacuum/7/5/1/2; mop-floor mop/7/10/1/2; wipe-shoe-rack wipe/30/10/1/1 |
| balcony | mop-floor mop/30/15/2/1; wipe-railing wipe/30/10/1/1 |
| office | dust-desk dust/7/5/1/2; vacuum vacuum/7/10/1/2; disinfect-keyboard disinfect/14/5/1/2 |
| kids-room | vacuum vacuum/3/10/1/2; dust dust/7/10/1/2; disinfect-toys disinfect/14/15/2/2; wash-bedding wash-textiles/7/15/2/3 |
| pantry | wipe-shelves wipe/30/20/2/2; mop-floor mop/30/10/1/1 |
| fridge | wipe-shelves wipe/30/20/2/3; disinfect-seals disinfect/90/10/1/2 |
| freezer, oven, stove (in this order) | defrost defrost/180/60/3/2 · wipe-inside wipe/30/30/3/2 · wipe wipe/3/5/1/3 |
| hood | change-filters change-filters/90/15/2/2; wipe wipe/30/10/1/1 |
| microwave, kettle (in this order) | wipe-inside wipe/7/5/1/2 · descale descale/30/10/1/2 |
| washing-machine | disinfect-drum disinfect/30/10/1/2; wipe-seal wipe/14/5/1/2 |
| dishwasher | wipe-filter wipe/30/10/1/2; descale descale/60/5/1/2 |
| coffee-machine | wipe wipe/7/5/1/2; descale descale/60/15/1/2 |
| air-conditioner, radiators (in this order) | change-filters change-filters/30/20/2/2 · dust dust/30/15/2/1 |
| windows | clean clean-windows/90/45/3/1; wipe-sills wipe/30/10/1/1 |
| curtains | wash wash-textiles/180/30/2/1; vacuum vacuum/60/10/1/1 |
| mattress | vacuum vacuum/90/20/2/2 |

`notify`: `push` for `descale`, `change-filters` and `defrost`; otherwise `never` when `everyDays` < 7 and `digest` from 7 days up.

Templates (rooms in this order; appliances in brackets):

- `studio`: kitchen [fridge, stove, hood, microwave, kettle]; bathroom [washing-machine]; living-room [mattress, windows, curtains, radiators]; hallway [].
- `apartment`: kitchen [fridge, freezer, oven, stove, hood, microwave, dishwasher, kettle, coffee-machine]; bathroom [washing-machine]; living-room [air-conditioner, windows, curtains, radiators]; bedroom [mattress, windows, curtains, radiators]; office [windows, radiators]; hallway []; balcony [].
- `house`: kitchen [same as apartment]; pantry []; bathroom [washing-machine]; bathroom []; living-room [air-conditioner, windows, curtains, radiators]; bedroom [mattress, air-conditioner, windows, curtains, radiators]; bedroom [mattress, windows, curtains, radiators]; kids-room [mattress, windows, curtains, radiators]; office [windows, radiators]; hallway []; balcony [].

Format the file with `npm --prefix api run format`, because Prettier checks JSON.

### Step 2. Template builder (`templates.js`)

```javascript
// Copies the default chores into every room, so one document read gives the whole tree (DATA-3).
export function buildTemplateDocument(catalog, template) {
  const choresOf = (field, id) =>
    catalog.chores.filter((chore) => chore[field] === id);
  return {
    roomTypes: template.rooms.map((room) => room.roomType), // the summary read with select()
    rooms: template.rooms.map((room) => ({
      roomType: room.roomType,
      chores: choresOf("roomType", room.roomType),
      appliances: room.appliances.map((appliance) => ({
        appliance,
        chores: choresOf("appliance", appliance),
      })),
    })),
  };
}
```

The chore copies keep their `id` and all their fields. Firestore allows arrays of maps that contain arrays; there is never an array directly inside an array.

### Step 3. Storage module (`api/src/db/catalog.js`)

Collections: `catalogRoomTypes`, `catalogAppliances`, `catalogActions`, `catalogChores`, `catalogTemplates`, in a frozen `COLLECTIONS` map keyed by kind. The `catalog` prefix keeps a future collection-group query on households' `chores` from matching the library. Document ID = key; items are returned as `{ id, ...data }` (DATA-2). The order is document-ID order, Firestore's default, so no order field is stored; the web app sorts by the translated name where it needs to. Every method calls `getDb(projectId)` inside the method, never when the store is created, so `createApp({})` still starts.

```javascript
export function createCatalogStore(projectId) {
  const collection = (kind) => getDb(projectId).collection(COLLECTIONS[kind]);
  return {
    async listItems(kind) {
      return toRecords(await collection(kind).get());
    },
    async listTemplateSummaries() {
      return toRecords(await collection("templates").select("roomTypes").get());
    },
    async getTemplate(templateId) {
      const snapshot = await collection("templates").doc(templateId).get(); // one read (R6)
      return snapshot.exists ? toRecord(snapshot) : null;
    },
    write: (catalog) => writeCatalog(getDb(projectId), catalog),
  };
}
```

`writeCatalog(db, catalog)` creates one `db.batch()`. For each list kind and each item `{ id, ...fields }` it calls `batch.set(db.collection(COLLECTIONS[kind]).doc(id), fields)`. For each template it calls `batch.set(…doc(template.id), buildTemplateDocument(catalog, template))`. Then `await batch.commit()`, and it returns `{ roomTypes: n, … }` counts for the log. A full `set` without merge and without timestamps makes a second run identical to the first (R3). A comment notes the batch limit: 91 writes against Firestore's 500.

### Step 4. Router (`api/src/routes/catalog.js`)

- `export const CATALOG_KEY_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;`
- A fixed map `{ "/room-types": "roomTypes", "/appliances": "appliances", "/actions": "actions", "/chores": "chores" }`. One explicit `router.get(path, …)` per entry answers `res.json(await catalogStore.listItems(kind))`, so an unknown kind falls through to `notFound` (API-1).
- `GET /templates` answers `res.json(await catalogStore.listTemplateSummaries())`.
- `GET /templates/:templateId`:

```javascript
router.get("/templates/:templateId", async (req, res) => {
  const { templateId } = req.params;
  // Allow-list before the read: Express decodes %2F, and doc("a/b") would read another path (SEC-9).
  const template = CATALOG_KEY_PATTERN.test(templateId)
    ? await catalogStore.getTemplate(templateId)
    : null;
  if (!template) {
    return res.status(404).json({ error: "Template not found" });
  }
  res.json(template);
});
```

The routes are public. The catalog holds no user or household data, and a comment says that `auth-api` may revisit this.

### Step 5. App wiring (`app.js`)

Import `createCatalogStore` and `createCatalogRouter`, and mount `app.use("/api/catalog", createCatalogRouter({ catalogStore: createCatalogStore(firebaseProjectId) }))` after the health router. No new `createApp` option.

### Step 6. Seed command (`seed.js`, `package.json`)

`seed.js` imports the JSON (`with { type: "json" }`). It reads `loadConfig(process.env).firebaseProjectId` and logs `Writing the catalog to project <id>`. Then it runs `createCatalogStore(id).write(catalog)` and logs the counts (`9 room types, 15 appliances, 10 actions, 54 chores, 3 templates`). A failure, a missing project ID included, logs `error.message` and sets `process.exitCode = 1`. `finally` awaits `closeDb()`, so the process exits. "The emulator by default" means the environment of `dev`: `api/.env` from the example sets `FIRESTORE_EMULATOR_HOST`, and only removing that line reaches a real project, for `deploy`. The catalog is reference data the product needs, not demo data (DATA-7).

### Step 7. Locale files

`web/src/i18n/locales/catalog/{ro,en}.json` hold `{ "catalog": { "roomTypes": {}, "appliances": {}, "actions": {}, "chores": {}, "templates": {} } }`, with one entry per key in the source. Chores are named as short imperatives ("Șterge blaturile" / "Wipe the counters"). Templates: "Garsonieră" / "Studio", "Apartament cu 2–3 camere" / "2–3 room apartment", "Casă" / "House". No text may contain `{`, `}`, `@` or `|`, which are vue-i18n message syntax.

## Interfaces and data

| Method and path | Response |
| --- | --- |
| `GET /api/catalog/room-types`, `/appliances`, `/actions` | 200 `[{ "id": "kitchen" }, …]`, in ID order; `[]` when nothing is written |
| `GET /api/catalog/chores` | 200 `[{ "id", "roomType" or "appliance", "action", "recurrence": { "type": "elastic", "everyDays" }, "minutes", "effort", "importance", "notify" }, …]` |
| `GET /api/catalog/templates` | 200 `[{ "id": "apartment", "roomTypes": ["kitchen", …] }, …]` |
| `GET /api/catalog/templates/:templateId` | 200 `{ "id", "roomTypes", "rooms": [{ "roomType", "chores": [chore…], "appliances": [{ "appliance", "chores": [chore…] }] }] }`; 404 `{ "error": "Template not found" }` for an unknown or malformed ID |
| any of the above, database failure | 500 `{ "error": "Internal server error" }` (D9) |

- Data: five new root collections (Step 3); the planned household data model is unchanged.
- Command: `npm --prefix api run seed:catalog` (needs `api/.env`). Dependencies: none.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/catalog-source.test.js` | ids unique per kind and matching `CATALOG_KEY_PATTERN`; 9 room types, 15 appliances, 10 actions, 3 templates, 50–60 chores; every chore references an existing room type or appliance (exactly one) and an existing action; every room type and appliance has at least one chore; every template room references an existing room type and appliances | R1 | new |
| T2 | same | every chore has exactly the fields of R2: recurrence `{ type: "elastic", everyDays }` with an integer 1–365, minutes an integer 1–240, effort and importance in 1–3, notify in `never`/`digest`/`push` | R2 | new |
| T3 | same | for every id of every kind, the `ro` and `en` files (read with `readFile` from `../../web/src/i18n/locales/catalog/`) hold a non-empty string without `{}@\|` | R8 | new |
| T4 | `api/test/catalog.test.js` (project `demo-household-cleaning`) | `store.write(catalog)` twice: each collection holds exactly one document per source id, and every list and template read after the second write deep-equals the read after the first | R3 | new |
| T5 | same; `before` writes the catalog | the four list routes answer 200 with as many items as the source, and `kitchen-wipe-counters` deep-equals its source entry | R4 | new |
| T6 | same | `GET /templates` answers 200 with 3 items, each exactly `{ id, roomTypes }` with no `rooms` | R5 | new |
| T7 | same | `studio` answers 200; its kitchen room holds `kitchen-wipe-counters` and the `fridge` appliance with `fridge-wipe-shelves`; `nope` and `Bad%2Fid` answer 404 `{ error: "Template not found" }` | R6 | new |
| T8 | `api/test/catalog-empty.test.js` (project `demo-catalog-empty`, never written) | the five list routes answer 200 `[]`; `createApp({ logRequests: false })` without a project ID answers 500 `{ error: "Internal server error" }` on `/api/catalog/chores`, with `console.error` mocked | R7 | new |
| — | `api/test/*.test.js`, `web/src/i18n/__tests__/locales.spec.js` | the existing tests are unchanged; `locales.spec` now also covers `catalog/` | — | existing |

Test names describe behavior (TEST-6). Each HTTP file starts its app on port 0 (TEST-2) and calls `closeDb()` in `after`. Files that need different catalog states use different project IDs, because `node --test` runs each file in its own process against one emulator (TEST-4).

Commands: test and lint from `AGENTS.md`, with `npm --prefix web run lint` included for the Prettier check of the new JSON. Manual check, with `npm --prefix api run emulators` running and `api/.env` from the example: `npm --prefix api run seed:catalog` twice. Each run logs the project and `9 room types, 15 appliances, 10 actions, 54 chores, 3 templates`, and the Emulator UI shows the same document counts. Then `curl -s http://localhost:3000/api/catalog/templates/studio` (with `npm --prefix api run dev`) prints the tree.

## Placeholders and tech debt

None. TD-api-foundation-F1 stays open, because the 404 is sent directly and no code throws a 4xx error.

## Size

- Production code: about 140 changed lines in 6 files (`templates.js` ~20, `db/catalog.js` ~50, `routes/catalog.js` ~35, `seed.js` ~25, `app.js` ~5, `package.json` 1); data in 3 JSON files; new runtime dependencies: none
- Increment budget: fits

## Risks

- A text with vue-i18n syntax breaks the message at runtime: T3 rejects `{`, `}`, `@`, `|`.
- The source grows past one batch (500 writes): today it has 91; a comment at the batch names the limit.
- Running the seed against a real project by mistake: it happens only without `FIRESTORE_EMULATOR_HOST` and with credentials, and the log names the project first.
- Parallel test files share one emulator: only `catalog.test.js` writes the catalog collections, always with the same data, and the empty case uses its own project ID.

## Changes since the previous version

None (version 1).
