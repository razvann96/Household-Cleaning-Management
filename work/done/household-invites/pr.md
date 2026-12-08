---
task: household-invites
artifact: pr
branch: household-invites
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/37
---

# feat(invites): add household invite links (API)

## Summary

A household owner can create, list and revoke invite links through the API, and any signed-in user who holds a valid link can preview which household it opens and join it as a member, in one transaction. Links are multi-use, expire after 7 days, and only a SHA-256 hash of each token is stored. This is the API slice of roadmap item 37; the web UI follows in `invites-ui`.

## Changes

- `api/src/invites.js` (new): token helpers: 32-byte CSPRNG token in base64url (43 characters), SHA-256 `hashToken`, `TOKEN_PATTERN`, `INVITE_DAYS = 7`, and `redactInviteUrl`, which replaces the token in logged URLs (case-insensitive, like Express routing).
- `api/src/db/invites.js` (new): invite store over a new top-level `invites` collection (`householdId`, `tokenHash`, `createdBy`, `createdAt`, `expiresAt`): create (at most 10 active invites per household), list (active only, newest first, no token or hash), delete (checks the household), preview (two plain reads) and accept (one transaction: invite, household, profile read before any write; membership checked before the profile and the 10-member cap, so accepting again is idempotent).
- `api/src/db/households.js`: `MAX_MEMBERS = 10`; module-level `readHousehold`, `readHouseholdInTransaction` and `addMemberInTransaction` (`FieldPath("members", uid)` plus `arrayUnion` on `memberIds`) for use by the invite store.
- `api/src/routes/households.js`: owner-only `POST`, `GET /:householdId/invites` and `DELETE /:householdId/invites/:inviteId` behind `requireMember` and `requireRole("owner")` (401 → 404 → 403); `inviteId` validated; `CONFLICTS` exported.
- `api/src/routes/invites.js` (new): `GET /api/invites/:token` (preview: `householdName`, `invitedBy`, `expiresAt`, `alreadyMember`) and `POST /api/invites/:token/accept` (`{ householdId }`); malformed tokens answer 404 before any read, expired ones 410, a missing profile or a full household 409.
- `api/src/app.js`: `inviteStore` option, `/api/invites` mounted behind `requireAuth`, and a morgan format with a `safe-url` token so the request log never contains an invite token (the `dev` fields, without colours).
- `api/test/invites-api.test.js` (new): tests T1–T13.

No new dependency (`node:crypto` only); no configuration change; Firestore rules unchanged (browsers stay denied for `invites`).

| Method and path | Who | Responses |
| --- | --- | --- |
| `POST /api/households/:householdId/invites` | owner | 201 `{ id, token, expiresAt }` + `Location`; 401, 403, 404, 409 |
| `GET /api/households/:householdId/invites` | owner | 200 `[{ id, createdBy, createdAt, expiresAt }]`; 401, 403, 404 |
| `DELETE /api/households/:householdId/invites/:inviteId` | owner | 204; 401, 403, 404 |
| `GET /api/invites/:token` | any signed-in user | 200 preview; 401, 404, 410 |
| `POST /api/invites/:token/accept` | signed-in user with a profile | 200 `{ householdId }`; 401, 404, 409, 410 |

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Results at the tested commit: API 171 passed (13 new), web 241 passed, lint clean.

Manual checks (from `test-report.md`, 20 exploratory checks, all pass): start the emulators (`npm --prefix api run emulators`) and the API (`npm --prefix api run dev`), get ID tokens with `npm --prefix api run token` and create profiles with `PUT /api/me`. Then:

- The owner creates two links: 201, distinct 43-character tokens, expiry 7 days; the stored document holds only `tokenHash`.
- A non-member previews (`alreadyMember: false`), two users accept the same link, a member and the owner accept again (no change, the owner stays `owner`).
- A plain member gets 403 on the owner routes; a revoked or malformed token gets 404, an expired one 410; a user without a profile gets 409.
- Caps: the 11th active invite and the 11th member get 409; 12 parallel accepts into a household of 1 give exactly 10 members.
- The API's request log shows `/api/invites/:token`, never a token.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None. Expired invite documents are left in place and filtered when read (out of scope). The review noted (F1, nit, accepted) that production code is about 306 lines without comments and blank lines, at the edge of the ~300-line budget.

## Follow-ups

- invites-ui: Settings section to create, copy, share (Web Share, `mailto:`), show as QR code and revoke links; a `/join/:token` page with preview and Join.
- members-manage-api: leave, remove a member, transfer ownership, with TD-auth-api-F1 (stale member names).
- members-manage-ui: the members list in Settings with those actions.
- household-switcher: `GET /api/households` with names and a switcher in the navigation.
