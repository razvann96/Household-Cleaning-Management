---
task: household-invites
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: household-invites

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

Size: 367 changed lines in `api/src` (306 without comments and blank lines) in 6 files; the plan estimated ~260. The difference is mostly Prettier wrapping in `db/invites.js` and the comments. No new dependency.

## Increment 1: plan step "1. Pure helpers"

- Commit: `18fd680` feat(invites): add invite token helpers
- Changes: `api/src/invites.js`: `INVITE_DAYS`, `TOKEN_PATTERN`, `hashToken`, `createToken`, `redactInviteUrl`, as in the plan
- Decisions: none
- Tests: T13 (in increment 7)
- Review focus: the redaction regex (`/^(\/api\/invites\/)[^/?#]+/i`) against `req.originalUrl`
- Deviation from the plan: none

## Increment 2: plan step "2. Household helpers"

- Commit: `18c0aee` feat(households): add household read and member helpers for other stores
- Changes: `api/src/db/households.js`: `MAX_MEMBERS`; module-level `householdRef`, `readHouseholdInTransaction`, `readHousehold`, `addMemberInTransaction`; the store's private `household()` now calls `householdRef`
- Decisions: the store's `household()` reuses `householdRef` instead of repeating the path (one line)
- Tests: T8–T11 (in increment 7)
- Review focus: `addMemberInTransaction` uses `new FieldPath("members", uid)` and `arrayUnion`
- Deviation from the plan: added `readHousehold(projectId, householdId)`, a plain-read twin of `readHouseholdInTransaction`. Why: `previewInvite` does two plain reads (plan v2), and reading `households` directly in `db/invites.js` would break DATA-1. Impact: one exported function of 4 lines

## Increment 3: plan step "3. Invite store"

- Commit: `dfc34ac` feat(invites): add the invite store
- Changes: `api/src/db/invites.js`: `MAX_INVITES` (exported for the 409 message), `toInvite`, `createInviteStore` with the five methods of the plan
- Decisions: `isActive(expiresAt, now)` helper for the four expiry comparisons; `createInvite` uses `tx.create` on an auto-ID ref
- Tests: T1–T11 (in increment 7)
- Review focus: `acceptInvite` order (all reads before writes, membership before profile and cap); `deleteInvite` checks `householdId` so an owner cannot revoke another household's invite by ID; `toInvite` never returns `tokenHash` or `householdId`
- Deviation from the plan: `previewInvite` reads the household through `readHousehold` (increment 2)

## Increment 4: plan step "4. Owner routes"

- Commit: `6090ca7` feat(invites): add owner routes to create, list and revoke invite links
- Changes: `api/src/routes/households.js`: `CONFLICTS` exported; `inviteStore` option; `inviteId` param handler; `POST`, `GET /:householdId/invites`, `DELETE /:householdId/invites/:inviteId` behind `requireRole("owner")`
- Decisions: the whole `CONFLICTS` object is exported, as the plan says (the critique's `PROFILE_CONFLICT` alternative was optional)
- Tests: T1–T5, T12 (in increment 7)
- Review focus: the 409 message uses `MAX_INVITES` from the store; `createdBy.name` comes from the caller's member entry
- Deviation from the plan: none

## Increment 5: plan step "5. Invites router"

- Commit: `712d102` feat(invites): add the preview and accept routes
- Changes: `api/src/routes/invites.js`: `createInvitesRouter({ inviteStore, now })`, `token` param handler, `GET /:token`, `POST /:token/accept`
- Decisions: none
- Tests: T4, T6–T12 (in increment 7)
- Review focus: the `token` param handler answers 404 before any store call; the member name is `req.user.name ?? req.user.email` (D54)
- Deviation from the plan: none

## Increment 6: plan step "6. App"

- Commit: `a0d9ba3` feat(invites): mount the invites router and redact tokens in the request log
- Changes: `api/src/app.js`: `inviteStore` option (default `createInviteStore`), passed to both routers; `/api/invites` mounted behind `requireAuth`; `morgan.token("safe-url")` and the colourless `dev` fields
- Decisions: the morgan token is registered once at module level (morgan's tokens are global)
- Tests: T12, T13 (in increment 7)
- Review focus: the log format no longer contains `:url`
- Deviation from the plan: none

## Increment 7: plan step "7. Tests"

- Commit: `997ab3c` test(invites): cover invite links, preview and accept
- Changes: `api/test/invites-api.test.js`: T1–T13
- Decisions: fixtures (households, invites, expired and full cases) are written straight to Firestore with their own IDs; T7's malformed-token check runs against a second app whose `inviteStore` methods throw, so a 404 proves no read
- Tests: T1 create (201, Location, pattern, distinct tokens, expiry, only the hash stored); T2 cap 409 with an expired invite not counted; T3 list (active only, newest first, exact keys); T4 revoke then 404 on preview and accept, unknown ID 404; T5 member 403 ×3, count unchanged; T6 preview keys and `alreadyMember`; T7 short token 404 without a read, expired 410 on both; T8 two joiners, members, `memberIds`, profiles; T9 member and owner accept with no change; T10 full household 409, no change; T11 no profile 409 and deleted household 404; T12 401 on the five routes; T13 redaction
- Review focus: the "nothing changed" checks compare whole documents before and after
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 171 passed, 0 failed (13 new) |
| lint: `npm --prefix api run lint` | no problems |
| manual: app with `logRequests` on, `GET /api/invites/<43 chars>` and `POST /API/Invites/<43 chars>/accept` without a bearer | logged `GET /api/invites/:token 401 3.232 ms - 35` and `POST /API/Invites/:token/accept 401 …`; no token in the log |

The web side did not change, so its build, tests and lint were not run.

## Notes for testing

- Start the emulators (`npm --prefix api run emulators`) and the API (`npm --prefix api run dev`); get ID tokens with `npm --prefix api run token`.
- A user needs a profile (`PUT /api/me`) before accepting; the owner creates the link with `POST /api/households/:householdId/invites` and shares the `token`.
- Manual check from the plan: after `GET /api/invites/<token>`, the API terminal shows `/api/invites/:token`, never the token.
- The log lines are no longer coloured (same fields as morgan's `dev`).
