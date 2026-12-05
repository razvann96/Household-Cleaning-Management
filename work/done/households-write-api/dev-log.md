---
task: households-write-api
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: households-write-api

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

Step 0 (no commit): demo data hash before any change `d7452a81…17ad0`; equal after Step 3 and again after the last commit.

## Increment 1: plan step "1. Names copy (R3)"

- Commit: `ee97598` feat(households-write-api): add an API copy of the catalog names
- Changes: `api/src/catalog/names/{ro,en}.json`: byte copies of the web files; `api/src/seed/demo.js`: imports the API copy; `api/test/catalog-source.test.js`: T3
- Decisions: none
- Tests: T3: both API copies deep-equal the web files' `catalog` object
- Review focus: none
- Deviation from the plan: none

## Increment 2: plan step "2. `dates.js` cache (TD-seed-data-F2)"

- Commits: `49d6b85` refactor(households-write-api): cache one date formatter per time zone; `dc20151` refactor(households-write-api): simplify the date formatter cache
- Changes: `api/src/dates.js`: one module-level `Map` keyed by `locale|timeZone`, used by `dayKey` and `zoneOffset`; the option objects are unchanged
- Decisions: one map keyed by locale and zone instead of one map per kind with a `formatterFor(cache, …)` helper (the first commit), because each locale is used with exactly one set of options; the second commit replaces the first, smaller diff
- Tests: existing `dates.test.js`, `recurrence.test.js`, seed tests unchanged and passing
- Review focus: the key ignores the options: correct only while each locale has one options set (comment says so). The map grows per zone, bounded by the IANA list, since zones are validated (Step 5) or stored
- Deviation from the plan: the plan's `formatterFor(cache, timeZone, options)` became `formatter(locale, options)`, same behaviour, fewer lines (budget)

## Increment 3: plan step "3. Shared builder"

- Commit: `c39d551` refactor(households-write-api): move the room and chore builders to a Faker-free module
- Changes: `api/src/catalog/build.js`: `buildRooms`, `buildChores` moved unchanged except `assignee: null`; `api/src/seed/households.js`: imports them, assigns Faker assignees per chore before `withFixedRules`, header comment "Deterministic" (TD-seed-data-F1)
- Decisions: none
- Tests: existing `seed-generate`, `seed-demo`; Step 0 hash equal
- Review focus: Faker call order (one `arrayElement` per chore, before `withFixedRules`) and the key order of the chore object (assignee stays last), both proven by the hash
- Deviation from the plan: none

## Increment 4: plan step "4. Staggered first due days (R4)"

- Commit: `5016a18` feat(households-write-api): build a new household with staggered first due days
- Changes: `api/src/catalog/build.js`: `firstDueAt(recurrence, slot, groupSize, today, timeZone)`, `buildNewHousehold`
- Decisions: the snippet's signature with `groupSize` (critique suggestion 1); fixed rules get the slot and group size of their (undefined) `everyDays` key, which they ignore (suggestion 2: pass them anyway). Catalog chores are all elastic, so the fixed branch is reached only by the unit test
- Tests: T4 (`catalog-build.test.js`): house at a `now` where UTC and Bucharest days differ: every `nextDueAt` is a local midnight in `[today, today + everyDays − 1]`, daily ones today, `min(k, everyDays)` distinct days per group, the 90-day group's latest day ≥ today + 45; same output twice; fixed weekly Saturday rule on a Saturday is due today
- Review focus: `today` comes from `dayKey(now, timezone)`, not UTC; the two passes (group count, then slots)
- Deviation from the plan: none

## Increment 5: plan step "5. Validation (R5)"

- Commit: `cf57b9d` feat(households-write-api): validate household create and change bodies
- Changes: `api/src/validation/households.js`: `canonicalTimeZone`, `parseCreateBody(body, templateIds)`, `parsePatchBody(body)`
- Decisions: a small `collect` helper returns all field errors at once; an absent `locale` is left out of `value`; the template list is passed in, so the module stays free of the catalog import
- Tests: none in this commit; covered by T5 and T7 in increment 7 (HTTP)
- Review focus: the zone pattern plus `resolvedOptions()`: `+01:00` refused, `europe/bucharest` stored as `Europe/Bucharest`; non-string values (arrays, numbers) fail every check
- Deviation from the plan: none

## Increment 6: plan step "6. Storage (R1, R6, R7, R8)"

- Commit: `0405623` feat(households-write-api): create and update households in transactions
- Changes: `api/src/db/users.js`: `readProfileInTransaction`, `linkHouseholdInTransaction`, a shared `userRef`; `api/src/db/households.js`: `toHousehold` (extracted), `MAX_OWNED`, `createHousehold`, `updateHousehold`
- Decisions: `updateHousehold` re-anchors `lastDoneAt` as well as `nextDueAt` (plan says both); chores without either date get no write
- Tests: none in this commit; covered by T1, T2, T6–T8 in increment 7
- Review focus: transaction order (all reads before writes); the `ownerId` query with `select()` read inside the transaction; `tx.update(ref, changes)` writes only the parsed fields (DATA-6)
- Deviation from the plan: none

## Increment 7: plan step "7. Routes (R1, R2, R5–R8)"

- Commit: `121a3e1` feat(households-write-api): add POST and PATCH household routes
- Changes: `api/src/middleware/roles.js`: `requireRole(role)`; `api/src/routes/households.js`: `POST /`, `PATCH /:householdId`, `NAMES`, `TEMPLATE_IDS`, `CONFLICTS`; `api/test/households-write.test.js`: T1, T2, T5–T8
- Decisions: owner name is `req.user.name ?? req.user.email` (both normalised to `null` by `authenticate`, so never `undefined`); 409 messages in a `CONFLICTS` map
- Tests: T1 house 201 + `Location`, body equals GET, 11 rooms incl. `bedroom-2`, 85 chores with null assignee and lastDoneAt, choreCount sum 85, ID in `/api/me`; T2 `locale: "en"` → `Kitchen` and the English title, no locale → `Bucătărie`; T5 five invalid bodies → 400 naming only that field, `householdIds` unchanged; T6 no profile → 409 and nothing written, 10 owned → 409; T7 owner rename 200 (zone kept), member 403, no token 401, unknown ID 404, `{}` 400; T8 due 10 Dec Bucharest → 10 Dec New York after the zone change
- Review focus: answer order on PATCH (401, 404/403, 403, 400); `build` runs inside the transaction so the profile locale is read atomically
- Deviation from the plan: none

## Budget

Production code: 396 added / 53 removed lines in 9 code files plus 2 data files; about 300 added lines without comments, blank lines and the ~40 moved lines. Over the plan's ~310 estimate; the user accepted the overshoot instead of splitting out PATCH (R7/R8). No new dependency.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 60 passed, 0 failed |
| lint: `npm --prefix api run lint` | no problems |

Increments 1–4 were each tested and linted before their commit. Increments 5–7 were checked together, in one full run on the combined tree, which is the tree at HEAD. That is safe for increment 5 because nothing imports the validation file before increment 7. It is safe for increment 6 because both `db/` files are already in their final state and increment 7 does not touch them.

One earlier full run (after increment 2, first version) failed `test\households.test.js` at file level; the output was not captured and all five later full runs passed. Possibly emulator start-up timing; watch for it.

## Notes for testing

- Start the emulators (`npm --prefix api run emulators`) and the API; get a token with `npm --prefix api run token`, then `PUT /api/me` before `POST /api/households` (otherwise 409).
- Body: `{ "name": "Casa", "timezone": "Europe/Bucharest", "templateId": "house", "locale": "en" }`; templates `studio`, `apartment`, `house`.
- A user may own at most 10 households; each demo owner already owns one.
