---
task: chore-catalog-api
artifact: pr
branch: chore-catalog-api
base: main
updated_commit: none     # origin/main had no new commits; the branch was not updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/5
---

# feat(api): serve the chore catalog from Firestore with read-only routes

## Summary

The API serves the default chore library (9 room types, 15 appliances, 10 actions, 54 default chores and 3 home templates) from Firestore, by stable keys, so onboarding and the household tasks can build on it. A `seed:catalog` command writes the catalog idempotently. The web app gets the Romanian and English name for every key.

## Changes

- `api/src/catalog/catalog.json`: the library source (data); `api/src/catalog/templates.js`: builds one denormalized template document (rooms → appliances → chores)
- `api/src/db/catalog.js`: storage module with `write`, `listItems`, `listTemplateSummaries`, `getTemplate`; document ID = key, full `set` so a second run gives the same result
- `api/src/routes/catalog.js`, `api/src/app.js`: public `GET /api/catalog/{room-types,appliances,actions,chores,templates}` and `/templates/:templateId` (404 for an unknown or malformed ID; empty catalog gives `[]`; database failure gives 500)
- `api/src/catalog/seed.js`, `api/package.json`: `npm --prefix api run seed:catalog`
- `web/src/i18n/locales/catalog/{ro,en}.json`: a name for every catalog key
- Tests: `api/test/catalog-source.test.js`, `catalog.test.js`, `catalog-empty.test.js`

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix api run lint && npm --prefix web run lint
```

Manual check (Java 21 on `PATH`): copy `api/.env.example` to `api/.env`, run `npm --prefix api run emulators`, then `npm --prefix api run seed:catalog` twice (same counts both times), `npm --prefix api run dev` and `curl -s http://localhost:3000/api/catalog/templates/studio`. Round 1 of the test report: API 22 passed, web 13 passed, build and lint clean.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- None new. `daily-digest` will need server-side catalog texts, because the names live in the web locale files.
