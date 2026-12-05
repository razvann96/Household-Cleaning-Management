---
task: households-write-api
artifact: pr
branch: households-write-api
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/12
---

# feat(api): create and edit households

## Summary

A signed-in user creates a household from a catalog template (studio, apartment, house), with its rooms, appliances and chores ready and their first due days staggered over each chore's first interval. The owner can rename the household or change its time zone; a zone change keeps every chore due on the same calendar day.

## Changes

- `POST /api/households` `{ name, timezone, templateId, locale? }`: 201 with `Location`; writes the household (caller as `owner`), rooms, appliances, 85 chores for the house template (`assignee: null`, `lastDoneAt: null`), each room's `choreCount` and the caller's `householdIds` link in one transaction (`api/src/routes/households.js`, `api/src/db/households.js`, `api/src/db/users.js`). 409 without a profile or with 10 owned households.
- `PATCH /api/households/:householdId` `{ name?, timezone? }` for the owner only, through a new `requireRole("owner")` middleware (`api/src/middleware/roles.js`); a time zone change re-anchors each chore's `nextDueAt` and `lastDoneAt` to local midnight of the same day in the new zone, in the same transaction.
- Body validation by hand, no new dependency: trimmed name of 1–60 characters, IANA zone (pattern plus `Intl.DateTimeFormat`, stored in canonical form), known template, locale `ro` or `en`; 400 `{ error, fields }` (`api/src/validation/households.js`).
- Pure, Faker-free household builder: `buildRooms` and `buildChores` moved from the seed, plus `firstDueAt` and `buildNewHousehold` with deterministic staggered first due days (`api/src/catalog/build.js`). The seed now imports them; its demo output is unchanged (same hash before and after).
- An API copy of the catalog names in Romanian and English (`api/src/catalog/names/{ro,en}.json`), kept equal to the web files by a test; the demo seed reads it (`api/src/seed/demo.js`).
- One cached `Intl.DateTimeFormat` per locale and time zone in `api/src/dates.js` (TD-seed-data-F2); the seed's generator is described as deterministic, not pure (TD-seed-data-F1).
- Tests: `api/test/households-write.test.js` (HTTP, against the emulators), `api/test/catalog-build.test.js`, one new case in `api/test/catalog-source.test.js`.
- Size: about 396 added and 53 removed production lines in 9 code files plus 2 name data files, over the ~300-line budget; accepted instead of splitting out PATCH. No new runtime dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (from the test report): start the emulators (`npm --prefix api run emulators`) and the API, get a token with `npm --prefix api run token` and call `PUT /api/me` first. Then:

- `POST /api/households` `{ "name": "  Casa  ", "timezone": "Europe/Bucharest", "templateId": "house", "locale": "en" }` gives 201 with `Location` and the name `Casa`; `GET …/rooms` lists 11 rooms (`Kitchen`, `bedroom-2`, …), `GET …/chores` 85 chores, `GET /api/me` the new ID.
- Without `locale` (Romanian profile), the rooms are named in Romanian; `timezone: "europe/bucharest"` is stored as `Europe/Bucharest`.
- A blank or 61-character name, `Mars/Base`, `+01:00`, an unknown template or `locale: "fr"` give 400 naming the field, and nothing is written.
- No profile gives 409; the 11th owned household gives 409; 12 parallel POSTs give 10 × 201 and 2 × 409.
- PATCH by a member who is not the owner gives 403, an empty body 400; `PATCH { "timezone": "America/New_York" }` keeps all 85 chores due on the same calendar day, at local midnight.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None added as placeholders. Code review findings accepted as debt, recorded by task-doc-updates: F1, a time zone change writes one update per chore in one transaction, with no guard against the 500-write limit once `chores-write-api` lets households grow; F2, two meanings of `name` in the POST handler; F3, the 11th-household test does not assert that nothing was written.
- Resolved: TD-seed-data-F1, TD-seed-data-F2. TD-auth-api-F1 moves to `household-invites`.
- Known issue: a time zone change sets `lastDoneAt` to local midnight, so the time of day of the last completion is lost (low).

## Follow-ups

- onboarding-exclusions: `POST /api/households` accepts unticked rooms, appliances and chores (before or with `onboarding-ui`).
