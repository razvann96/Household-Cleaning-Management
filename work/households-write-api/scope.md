---
task: households-write-api
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: households-write-api
roadmap_item: households-write-api
---

# Scope: Create and edit households

## Goal

A signed-in user creates a household from a catalog template (studio, apartment, house), with its rooms, appliances and chores ready and their first due days spread out, and the owner can rename it or change its time zone.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `POST /api/households` `{ name, timezone, templateId, locale? }` writes the household (caller as `owner` in `members` and `memberIds`), its rooms (IDs as the seed: `kitchen`, `bedroom-2`), their appliances, the chores (`assignee: null`, `lastDoneAt: null`), each room's `choreCount`, and appends the ID to the caller's `householdIds`, all in one transaction (DATA-5) | Given a profile, when the house template is posted, then 201 with `Location: /api/households/<id>` and the household as `GET` returns it; `GET .../rooms` and `.../chores` list 11 rooms and 85 chores; `GET /api/me` lists the ID |
| R2 | Names come from an API copy of the catalog names (`ro`, `en`) in the body's `locale`, defaulting to the profile's `locale` | Given `locale: "en"`, then the kitchen room is named `Kitchen` and its chores carry English titles; without `locale`, Romanian names |
| R3 | A test keeps the API copy equal to `web/src/i18n/locales/catalog/{ro,en}.json`; the demo seed reads the API copy instead of the web file | Given a key changed in only one copy, then the test fails; `npm run seed` writes the same names as before |
| R4 | First due days are staggered deterministically: each chore's `nextDueAt` is a local midnight from today up to the end of its first interval, in the household's time zone | Given the house template, then every `nextDueAt` lies in `[today, today + everyDays − 1]`, daily chores are due today, and two runs with the same "now" give the same days |
| R5 | Body validation before any write (API-5, SEC-9): `name` a trimmed string of 1–60 characters, `timezone` a valid IANA zone, `templateId` an existing template, `locale` `ro` or `en`; unknown fields ignored | Given a blank name, `Mars/Base`, an unknown template or `locale: "fr"`, then 400 `{ error, fields }` naming that field, and nothing is written |
| R6 | `POST` answers 409 when the caller has no profile (`PUT /api/me` first) or already owns 10 households | Given no `users/{uid}`, then 409 and no household is written; given 10 owned, the 11th gets 409 |
| R7 | `PATCH /api/households/:householdId` `{ name?, timezone? }` behind `requireMember` and a new `requireRole("owner")` (SEC-5): changes only the given fields (DATA-6), same validation as R5, at least one field | Given the owner, then 200 with the updated household; a member who is not the owner gets 403; no token 401, unknown ID 404, an empty body 400 |
| R8 | A `timezone` change re-anchors every chore's `nextDueAt` and `lastDoneAt` to the same calendar day at local midnight in the new zone, in the same batch as the household | Given a chore due on 2026-12-10 in `Europe/Bucharest`, when the zone becomes `America/New_York`, then `GET .../chores` still shows it due on 2026-12-10 in the new zone |

## Out of scope

- Unticking rooms, appliances or chores at creation (follow-up `onboarding-exclusions`, needed by `onboarding-ui`).
- Deleting a household, invitations, members, roles beyond the owner check (`household-invites`).
- Rooms and chores write routes (`rooms-write-api`, `chores-write-api`); a route listing my households (`GET /api/me` already gives `householdIds`).
- Any web change: onboarding comes with `onboarding-ui`.
- Refreshing `members[uid].name` when the user's Google name changes (TD-auth-api-F1): the name is a copy taken when the member joins; the debt moves to `household-invites`.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| API copy of the catalog names, `locale` in the body, a sync test | the API deploys alone; the later digest needs the same copy (D26) | two copies of the names, kept equal by a test | chosen |
| Names sent by the client | no server copy | about 100 strings to validate per request; the client decides the stored names | rejected |
| Keys only, translated in the web app | one language per viewer | every view and the digest must handle `name: null` | rejected |
| Read `web/` files at runtime (as the seed does) | no copy | breaks when the API is deployed without `web/` | rejected |
| Staggered first due days | no pile on day one (brief: calm onboarding) | a small spreading rule to test | chosen |
| Due after one interval / all due today / never due | simpler | waves of chores on one day, 85 chores today, or chores that never show | rejected |
| One transaction: read profile, write household, rooms, chores, profile | atomic; house template ≈ 98 writes, under the 500 limit | none at this size | chosen |
| Re-anchor chores on a time zone change | due days stay on the same calendar day | up to about 85 extra writes, once | chosen |
| Validation by hand (as `routes/households.js`) | no dependency (D8); few fields | some repeated checks | chosen |
| zod or express-validator | declarative schemas | a new runtime dependency for four fields | rejected |
| IANA check with `Intl.supportedValuesOf("timeZone")` or a `DateTimeFormat` try/catch | built in, no dependency | the list omits some aliases; the mechanism is chosen in planning | chosen |

Sources:

- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/supportedValuesOf
- https://masswerk.at/tzintl/ (aliases missing from the list)
- https://npm-compare.com/express-validator,joi,sherif,validator,yup,zod

## Constraints and assumptions

- No new runtime dependency; storage only through `api/src/db/` modules (DATA-1); due days with `dates.js` and `recurrence.js` (DATA-9).
- Household IDs are Firestore auto-IDs (match `ID_PATTERN`). `members[uid].name` is the token's `name`, else its `email`.
- Every catalog chore is elastic; the stagger rule must still accept a fixed rule (first occurrence from today).
- The seed's room and chore building (`buildRooms`, `buildChores`) is shared with the new code, not duplicated; the demo output stays the same (`seed-generate` tests pass unchanged).
- TD-api-foundation-F1 is fixed if the plan throws its own 4xx errors through `errorHandler`.

## Impact

- Code areas touched: `api/src/routes/households.js`, `api/src/db/households.js`, `api/src/db/users.js` (profile read in the transaction), a new household-building module shared with `api/src/seed/households.js`, `api/src/seed/demo.js` (names copy), a new `requireRole` middleware, new `api/src/catalog/names/{ro,en}.json`, README, ARCHITECTURE.
- Blast radius: medium. The first user write route; the seed's generator is refactored; read routes unchanged.
- Increment budget: fits, tightly (about 250–300 production lines, about 8 files; the name files are data copies).

## Split and placeholders

Not needed. Exclusions at creation are a follow-up, not a placeholder: `POST` without them is complete.

## Follow-ups

- onboarding-exclusions: `POST /api/households` accepts unticked rooms, appliances and chores (before or with `onboarding-ui`).

## Open questions

- None
