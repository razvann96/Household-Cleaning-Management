---
task: auth-api
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: auth-api

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

Order: the plan's steps are regrouped so that the tests pass after every commit (GIT-3); the final code follows the plan. Step 8 comes before the tests that need tokens; step 6 is split (`/api/me` mount in increment 3, the household mount in increment 5); steps 5 and 6 land together with T4, T5 and T7, because either half alone breaks every household test.

## Increment 1: plan step "1. Auth from the one app"

- Commit: `f77d4f3` refactor(api): share one firebase app for firestore and auth
- Changes: `api/src/db/firestore.js`: private `getApp(projectId)`, `getDb` uses it, new `getAuthClient`, `ID_PATTERN` moved here; `api/src/routes/households.js`: imports `ID_PATTERN`; `api/test/seed-generate.test.js`: import path
- Decisions: `getDb` calls `getApp` before `db ??=`, so a missing project ID still throws when the database is cached (the existing guarantee, checked in `firestore.test.js`); a plain `db ??= getFirestore(getApp(...))` would have skipped it
- Tests: none new; the existing 41 pass
- Review focus: `getDb` keeps the "missing project ID throws" behavior after caching
- Deviation from the plan: none

## Increment 2: plan step "8. Token command" (with step 9 configuration)

- Commit: `80dfbb9` feat(api): add token command for auth emulator users
- Changes: `api/src/seed/token.js`: `signInEmulatorUser`, `printToken`, CLI entry; `api/package.json`: `token` script; `api/.env.example`: `FIREBASE_AUTH_EMULATOR_HOST`; `api/test/helpers/auth.js`: `PID`, `createTestUser`, `idTokenFor`; `api/test/seed-guard.test.js`: T9 (guards)
- Decisions: `printToken` takes `log = console` as default; the CLI entry is the plan's `argv[1] === fileURLToPath(import.meta.url)`; the helper exports `PID` so test files share one definition
- Tests: T9 (part): the token command exits 1 without the Auth host and for a non-`demo-` project, with the seed's messages
- Review focus: the guard order in `printToken` (no SDK call before the checks); `getUser` before sign-in, since the emulator creates missing users
- Deviation from the plan: T9's unknown-uid case moved to `seed-demo.test.js` (increment 4). In `seed-guard.test.js` the one app is opened for `demo-seed-guard`, while a sign-in creates users in the emulator's default project, so "creates no Auth user" could not be checked there. Impact: same check, other file

## Increment 3: plan steps "2. authenticate", "3. Users storage", "4. /api/me routes" (and the `/api/me` part of step 6)

- Commit: `fa5e8fa` feat(api): add authenticate middleware and /api/me profile
- Changes: `api/src/middleware/auth.js`: `authenticate({ projectId })`; `api/src/db/users.js`: `createUserStore` with `getProfile`, `upsertProfile` (transaction), `saveProfile`; `api/src/routes/me.js`: `GET /`, `PUT /`; `api/src/app.js`: `userStore` option, `requireAuth`, `/api/me` mount; `api/test/me.test.js`: T1–T3
- Decisions: braces around the `throw` in `authenticate` (lint rule `curly: all`); `DEFAULT_LOCALE` constant in `users.js`. Before writing T1, a probe inside `emulators:exec` confirmed: an unsigned token with the right claims is accepted, a wrong `aud` gives `auth/argument-error`, a past `exp` `auth/id-token-expired`; emulator ID tokens carry `name` and `email`; Auth calls on a non-default project answer `auth/user-not-found`
- Tests: T1 (401 for no header, `Basic`, a malformed bearer, wrong `aud`, expired), T2 (201 with `Location` and the new profile, then 200 with the refreshed name), T3 (404 and no document before `PUT`, 200 after; no `createdAt`)
- Review focus: `authenticate` rethrows non-`auth/` errors (500); `upsertProfile` never writes `undefined`; `PUT` ignores the body
- Deviation from the plan: none. Note: the first test run at this commit reported 45 entries with 1 failure, while every later run reported 46 with none, so a whole file or hook failed rather than one assertion (a two-test file fits: `seed-demo.test.js` then). The log was not kept and the cause is unknown; the next four runs at this commit and five runs at the final commit (`d962346`, 50 entries) all passed

## Increment 4: plan step "7. Demo members in Auth and users"

- Commit: `cbf853c` feat(api): seed demo members into auth and users
- Changes: `api/src/seed/demo.js`: Auth host guard (third), `saveAuthUser` (update, else create), `saveProfile` per member, member count in the log; `api/src/seed/households.js`: `TODO(TD-seed-data-1)` line deleted; `api/test/seed-demo.test.js`: project `PID`, `seed-other`, `ENV` with the Auth host, T6, T7, T9 (unknown uid); `api/test/seed-guard.test.js`: T8
- Decisions: `saveAuthUser` is a private function in `demo.js`; the test helper has the same logic, kept separate so tests do not import seed internals
- Tests: T6 (after two runs, 4 Auth users with their names, `householdIds` of their household), T7 (`printToken` for `demo-apartment-1` returns 0; its token reads the household and chores), T8 (seed without the Auth host exits 1, no household), T9 (unknown uid exits 1, no Auth user in the default project)
- Review focus: the guard order keeps the old guard tests valid; idempotence of the Auth users
- Deviation from the plan: T7 is added here, before the routes require a token; it sends the token already and proves the 200 once increment 5 lands

## Increment 5: plan steps "5. Membership" and the household part of "6. Wiring"

- Commit: `d962346` feat(api): require membership on household routes
- Changes: `api/src/db/households.js`: `getHousehold` replaced by `getMemberHousehold`; `api/src/routes/households.js`: `requireMember(householdStore)` as the param handler, `TODO(TD-read-api-1)` deleted; `api/src/app.js`: `requireAuth` before the households router; `api/test/households.test.js`: T4, T5
- Decisions: the T5 403 case checks `/read-api-h1` and `/read-api-h1/chores`, so both a direct and a nested route are covered
- Tests: T4 (fixture in `PID`, `read-api-h1`, member token on every existing call; fake-store test renamed "the household route reads through the injected store", with `firebaseProjectId` and a token), T5 (401 without a token for an existing and an unknown household; 403 for the outsider; 404 for `/nope` and `/a%2Fb` with the member token, in the existing 404 test)
- Review focus: 401 comes before any read (mount order); `memberIds` never leaves `db/households.js`
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 50 passed, 0 failed (includes `test/helpers/auth.js`, a file with no tests) |
| lint: `npm --prefix api run lint` | no problems |
| manual: `emulators:exec "node src/seed/cli.js && node src/seed/token.js demo-apartment-1 && node src/seed/token.js nobody"` | seed logs 3 and 1 members; a token is printed; `nobody` exits 1 with "does not exist" |

Size: 12 files changed under `api/src`, `package.json` and `.env.example`, +278 / −27 lines; 10 source files; no new dependency.

## Notes for testing

- The local `api/.env` needs `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` (see `.env.example`); without it `npm run seed` and `npm run token` exit 1, and `npm run dev` answers 401 to every emulator token. The automated checks ran inside `emulators:exec`, which sets both hosts, so the `.env` path was not exercised.
- Flow (Git Bash): `npm --prefix api run emulators`, `npm --prefix api run seed`, `npm --prefix api run dev`; then `TOKEN=$(npm --prefix api run --silent token -- demo-apartment-1)` and `curl -i -H "Authorization: Bearer $TOKEN" localhost:3000/api/households/demo-apartment` (200); `demo-studio-1`'s token gets 403; no header gets 401.
- `PUT /api/me` with a token creates the profile (201), then refreshes it (200); `GET /api/me` answers 404 before the first `PUT`.
- The web Rooms pages now get 401 until `auth-web-google` sends tokens (expected).
- The seed log says "1 members" for the studio (plain count, not pluralized).
