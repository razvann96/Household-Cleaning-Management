---
task: auth-api
artifact: pr
branch: auth-api
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/10
---

# feat(api): authentication and household membership

## Summary

The API now knows who calls it. It verifies Firebase ID tokens, keeps a profile per user (`users/{uid}`) and lets only a household's members read it: no or invalid token gives 401, an unknown household 404 and a non-member 403. The demo seed creates real Auth emulator members, and `npm --prefix api run token -- <uid>` prints a token for manual checks.

## Changes

- `api/src/db/firestore.js`: one lazy Firebase app shared by Firestore and Auth (`getAuthClient`); `ID_PATTERN` moved here.
- `api/src/middleware/auth.js` (new): `authenticate` reads `Authorization: Bearer <token>`, checks it with `verifyIdToken` and sets `req.user = { uid, email, name }`. It answers 401 to a missing, malformed, forged or expired token; errors without an `auth/` code still give 500; tokens are never logged.
- `api/src/db/users.js` and `api/src/routes/me.js` (new): `PUT /api/me` creates the profile in one transaction (201 with `Location: /api/me`) or refreshes the name and e-mail from the token (200). `GET /api/me` reads the profile, or answers 404 without writing. `createdAt` is never returned.
- `api/src/db/households.js` and `api/src/routes/households.js`: `getMemberHousehold` replaces `getHousehold`, and `requireMember` guards every `/api/households/:householdId` route. `memberIds` never leaves the storage module.
- `api/src/app.js`: `authenticate` runs before the `/api/me` router and the households router, so the 401 comes before any read. The catalog and health routes stay public.
- `api/src/seed/demo.js`: a third guard (`FIREBASE_AUTH_EMULATOR_HOST` must be set), plus an idempotent Auth user and `users/{uid}` profile for each demo member.
- `api/src/seed/token.js` (new) and the `token` script in `api/package.json`: print an ID token for an existing emulator user. The command refuses (exit 1) when the Auth host is missing, the project ID does not start with `demo-` or the user does not exist.
- `api/.env.example`: `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`.
- Tests: new `api/test/me.test.js` and `api/test/helpers/auth.js`. The household tests and the seed tests now send real Auth emulator tokens.
- Size: about 278 lines added and 27 removed in 10 production source files, plus `package.json` and `.env.example`. No new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix api run lint && npm --prefix web run lint
```

Manual check (Git Bash). In `api/.env` (copied from `.env.example`), set `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`, then:

```bash
npm --prefix api run emulators        # separate terminal
npm --prefix api run seed
npm --prefix api run dev              # separate terminal
TOKEN=$(npm --prefix api run --silent token -- demo-apartment-1)
curl -i -H "Authorization: Bearer $TOKEN" localhost:3000/api/households/demo-apartment   # 200
curl -i localhost:3000/api/households/demo-apartment                                     # 401
```

- `demo-studio-1`'s token on `/demo-apartment` gives 403. A member's token on `/nope` gives 404.
- For a new user, `GET /api/me` gives 404 and writes nothing. `PUT /api/me` then gives 201, and a second `PUT` gives 200 with the same profile.
- The token command exits 1 for an unknown uid, without the Auth host, and with a project ID that does not start with `demo-`.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- Resolved: TD-read-api-1 (household routes were open) and TD-seed-data-1 (the demo members did not exist in Auth).
- Accepted in review, recorded in `docs/TECH_DEBT.md` by task-doc-updates:
  - F1: `PUT /api/me` does not refresh the member name copies in `households/{id}.members`.
  - F2: the API does not refuse to start when the Auth emulator host is set for a project whose ID does not start with `demo-`.

## Follow-ups

- auth-web-google: Google sign-in in the web app, which sends the token and calls `PUT /api/me` at sign-in. Until then, the web Rooms pages answer 401 (a known issue).
- households-write-api: keep the member name copies in sync with the profile (F1).
