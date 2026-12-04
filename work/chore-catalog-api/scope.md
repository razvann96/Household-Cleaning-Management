---
task: chore-catalog-api
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: chore-catalog-api
roadmap_item: chore-catalog-api
---

# Scope: Chore catalog in Firestore with read-only catalog routes

## Goal

The API serves the default chore library (room types, appliances, action categories, default chores and three home templates) from Firestore, by stable keys, so onboarding and the household tasks can build on it. The web app gets the Romanian and English text for every key.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A catalog source file in `api/` holds the full MVP library: the brief's 9 room types, ~14 appliances, 10 action categories, ~50–60 default chores and 3 templates (studio, 2–3 room apartment, house) | Given the source file, when the test checks it, then every key is unique per kind, every chore points to an existing room type or appliance and an existing action, and every value is in its allowed range |
| R2 | Each default chore has: key, room type or appliance, action, recurrence `{ type: "elastic", everyDays }`, minutes, effort 1–3, importance 1–3, notify `never`/`digest`/`push` | Given any chore in the source, when the test validates it, then all these fields are present with allowed values |
| R3 | `npm --prefix api run seed:catalog` writes the catalog to Firestore (the emulator by default), document ID = key; each template document stores its whole tree (rooms → appliances → default chores) | Given an empty emulator, when the command runs twice, then the catalog collections hold exactly one document per key and the result is the same as after one run |
| R4 | `GET /api/catalog/room-types`, `/appliances`, `/actions` and `/chores` return the items of one collection each, in a fixed order | Given a written catalog, when each route is called, then it answers 200 with every item of that kind and its fields |
| R5 | `GET /api/catalog/templates` returns the template summaries (key and room types), without the chore tree | Given a written catalog, when it is called, then it answers 200 with the 3 templates and no chores in the body |
| R6 | `GET /api/catalog/templates/:templateId` returns one template with its whole tree, from one document read | Given a written catalog, when `studio` is requested, then 200 with its rooms, appliances and chores; when an unknown ID is requested, then 404 `{ "error": … }` |
| R7 | An unwritten catalog or a database failure gives defined answers | Given an empty catalog, the lists answer 200 `[]`; given a failing database, a route answers 500 `Internal server error` (D9) |
| R8 | `web/src/i18n/locales/catalog/{ro,en}.json` give a name to every catalog key | Given the source file and both locale files, when the test runs, then every key has a non-empty text in Romanian and in English |

## Out of scope

- Writing or changing the catalog through the API; creating a household from a template (`households-write-api`, `onboarding-ui`).
- Showing the catalog in the web app (`rooms-chores-views`, `onboarding-ui`); only the locale files are added.
- Deleting catalog documents whose keys were removed from the source; fixed recurrence and one-off chores in the defaults (all defaults are elastic).
- Seasonal and maintenance chores beyond the brief's MVP list (`seasonal-maintenance`); demo households (`seed-data`).
- Cache headers (Express's default ETag only).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Catalog in Firestore collections, written by a command | data in the database the course requires; reused by `seed-data` and `deploy` | must be written before use; each request reads the database | chosen |
| Static module in the API | no database, no seeding | not stored in Firestore | rejected |
| Texts as keys only; RO/EN in the web locale files | one translation mechanism (vue-i18n, D13, D16); short API answers | server-rendered text (`daily-digest`) cannot read the web's files and will need its own copy | chosen |
| `{ ro, en }` in every item / `?locale=` query | the API alone is bilingual | texts outside vue-i18n; a language switch refetches (`?locale`) | rejected |
| List routes + denormalized template document | one query or one document read per route (DATA-3, no joins) | template trees copy chore data; the write command keeps them in sync | chosen |
| One bundle route / list routes only | one request / no copies | not resource per route (API-1) / onboarding would combine collections itself | rejected |
| `seed:catalog` command | explicit, idempotent, reusable in tests | one more step in development | chosen |
| Write at API startup / tests only | no extra step / nothing new | hidden write and the API needs the database to start (against D20) / empty catalog in development | rejected |

Sources:

- https://firebase.google.com/docs/firestore/manage-data/structure-data
- https://docs.cloud.google.com/firestore/quotas (1 MiB per document, 10 MiB per request)
- https://firebase.google.com/docs/firestore/reference/rest/v1beta1/StructuredQuery.md.txt (`select` as a field mask)
- https://nodejs.org/download/release/v26.11.0/docs/api/esm.md (JSON modules with `with { type: "json" }`, stable)
- https://www.homesandgardens.com/kitchens/how-often-should-you-descale-a-kettle, https://cluballiance.aaa.com/the-extra-mile/articles/prepare/home/items-that-need-a-deep-cleaning, https://www.today.com/shop/house-deep-clean-schedule-rcna198620 (default frequencies)

## Constraints and assumptions

- Budget: the catalog source file and the locale JSON files are data, not production code (user decision); only the JavaScript counts.
- The catalog routes are public: they hold no user or household data (SEC-5 applies to household routes); `auth-api` may revisit this.
- Storage goes through a storage module (DATA-1, DATA-2); routes never call Firestore directly. Tests run on the emulator (TEST-5).
- Default values are editable copies later; frequencies follow the sources above, rounded to whole days.
- If the plan throws its own 4xx error, it also removes TD-api-foundation-F1.

## Impact

- Code areas touched: new `api/src/catalog/` (source file, write command), a catalog storage module, `api/src/routes/catalog.js`, `api/src/app.js`, `api/package.json` (script), `web/src/i18n/locales/catalog/`
- Blast radius: low: new read-only routes and new collections; existing routes unchanged
- Increment budget: fits (~200 lines of JavaScript, ~8 files, no new dependency)

## Split and placeholders

Not needed.

## Follow-ups

- None new; `daily-digest` will need server-side catalog texts (noted above).

## Open questions

- None
