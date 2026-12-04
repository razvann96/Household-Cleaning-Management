---
task: auth-api
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: auth-api
roadmap_item: auth-api
---

# Scope: Authentication and membership in the API

## Goal

The API knows who calls it: it verifies Firebase ID tokens, keeps a profile per user (`users/{uid}`) and lets only a household's members read it. The demo households get real Auth emulator members, and a command prints a token for manual checks.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `authenticate` middleware: reads `Authorization: Bearer <token>`, verifies it with the Admin SDK (`verifyIdToken`), sets `req.user = { uid, email, name }` from the token only (SEC-2, SEC-4) | Given a valid emulator token, when a protected route is called, then it runs with that uid; without a header, with a malformed header or a forged/expired token, the answer is 401 `{ error }` |
| R2 | `PUT /api/me` (no body) creates the caller's profile on the first call and refreshes `displayName` and `email` from the token later, in one transaction (DATA-5) | Given a new user, when `PUT /api/me` runs, then 201 with `{ id, displayName, email, locale: "ro", householdIds: [] }`; a second call answers 200 with the same `householdIds` and the name from the token |
| R3 | `GET /api/me` returns the caller's profile, or 404 when none exists; it never writes (API-2) | Given a user without a profile, then 404 and no document is created; after `PUT`, then 200 with the profile |
| R4 | `requireMember` on every `/api/households/:householdId` route, after `authenticate`: 401 without a valid token (before any household read), 404 for an unknown or malformed household, 403 when the caller is not in `members`, otherwise the route runs (SEC-5); removes TD-read-api-1 | Given a seeded household, then no token → 401 (also for `/households/nope`), member token → 200, other user's token → 403, member token on an unknown ID → 404 |
| R5 | The seed creates an Auth emulator user for each demo member (uid `demo-apartment-1`…, name, e-mail) and a `users/{uid}` profile with its `householdIds`; reruns stay idempotent; removes TD-seed-data-1 | Given the emulators, when the seed runs twice, then each demo member exists once in the Auth emulator with a profile listing its household |
| R6 | `npm --prefix api run token -- <uid>` prints an ID token for an existing Auth emulator user; refuses (exit 1) without `FIREBASE_AUTH_EMULATOR_HOST` or with a project ID not starting with `demo-` (DATA-7) | Given the seeded emulator, when it runs for `demo-apartment-1`, then the printed token gets 200 from `GET /api/households/demo-apartment`; without the variable it exits 1 |
| R7 | The existing household-route tests send a member's Auth emulator token (requirement changed by R4, TEST-7); `api/.env.example` gains `FIREBASE_AUTH_EMULATOR_HOST`; README curls use the token | Given `npm --prefix api test`, then every existing household test passes with a token, and the new 401/403 tests pass |

## Out of scope

- Web sign-in, the token in the web API client, navigation guards (`auth-web-google`).
- `requireRole("owner")` and any write route on households (`households-write-api`).
- Editable profile fields (locale, time budget, digest time) and `PATCH /api/me` (`member-settings-ui`, `daily-plan-api`).
- Revocation checks (`verifyIdToken(token, true)`), session cookies, custom claims.
- Protecting the catalog routes: they stay public (no user data).
- TD-api-foundation-F1, unless the plan throws its own 4xx errors through `errorHandler`.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `firebase-admin` `verifyIdToken` | already a dependency (D19); accepts emulator tokens when `FIREBASE_AUTH_EMULATOR_HOST` is set; key rotation handled | one network fetch of Google's keys (cached) | chosen |
| `jose` with Google's public keys | standard JWT library | new runtime dependency; issuer, audience and emulator handling by hand | rejected |
| Firebase session cookies | server-side revocation, cookie sessions | a login endpoint and CSRF handling; the web app sends Bearer tokens (SEC-4) | rejected |
| `GET /api/me` that creates the profile (roadmap wording) | one call from the web app | breaks API-2 (GET never changes data) | rejected |
| `PUT /api/me` creates or refreshes; `GET` reads, 404 until then | keeps API-2; idempotent | one more call for the web app at sign-in | chosen |
| 403 for an existing household the caller does not belong to | clear 401/403/404 split (SEC-5, roadmap) | reveals that the ID exists | chosen |
| 404 for non-members too | hides existence | mixes "not found" with "not allowed" | rejected |
| Tests with real Auth emulator tokens | tests the real verification (TEST-5) | slower, needs the emulator (already used) | chosen |
| A fake token verifier injected into `createApp` | fast | does not test verification | rejected |
| A development bypass so the web Rooms pages keep working | no 401 in the web app until `auth-web-google` | a security hole that could ship | rejected |

Sources:

- https://firebase.google.com/docs/auth/admin/verify-id-tokens
- https://firebase.google.com/docs/emulator-suite/connect_auth
- https://firebase.google.com/docs/auth/admin/manage-cookies

## Constraints and assumptions

- The Admin SDK is initialized only in `api/src/db/firestore.js` (DATA-4); Auth comes from the same app. Profile storage is a `users` storage module (DATA-1).
- No new runtime dependency. Emulator tokens: the Admin SDK accepts them only while `FIREBASE_AUTH_EMULATOR_HOST` is set, which production never sets.
- Profile fields now: `displayName`, `email`, `locale` (`"ro"`), `householdIds`, `createdAt`; `timeBudget` waits for `daily-plan-api` / `member-settings-ui`. Responses exclude `createdAt` unless the plan exposes it as ISO (API-8, API-9).
- Membership is read from the household's `members` map (or `memberIds`), which never leaves the storage module.
- Tokens never appear in logs (SEC-10).

## Impact

- Code areas touched: `api/src/db/firestore.js`, new `api/src/middleware/auth.js`, new `api/src/db/users.js`, new `api/src/routes/me.js`, `api/src/routes/households.js`, `api/src/app.js`, `api/src/seed/` (users), new token command, `api/package.json` script, `api/.env.example`, README.
- Blast radius: medium. Every household route now needs a token; the web Rooms pages answer 401 until `auth-web-google` (a known issue to record).
- Increment budget: fits (about 8 production files, about 250 lines, no new runtime dependency).

## Split and placeholders

Not needed.

## Follow-ups

- None new. `auth-web-google` closes the web 401 known issue and adds `PUT /api/me` at sign-in.

## Open questions

- None
