---
task: household-invites
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: household-invites
roadmap_item: household-invites
---

# Scope: Household invite links (API)

## Goal

A household owner can create, list and revoke invite links through the API, and any signed-in user who holds a valid link can see which household it opens and join it as a member, atomically.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `POST /api/households/:householdId/invites` (owner only) creates a link valid for 7 days and returns its secret token once | Given the owner, when they POST, then 201 with `{ id, token, expiresAt }` (expiry = now + 7 days) and the stored invite holds only a SHA-256 hash of the token |
| R2 | The token is 32 bytes from a CSPRNG, base64url (43 characters) | Given two creates, then both tokens are 43 base64url characters and differ |
| R3 | At most 10 active (unexpired) invites per household | Given 10 active invites, when the owner creates another, then 409 and no invite is written |
| R4 | `GET /api/households/:householdId/invites` (owner only) lists the active invites, newest first, without tokens | Given one active and one expired invite, then the list has only the active one, with `id`, `createdBy`, `createdAt`, `expiresAt` and no token or hash field |
| R5 | `DELETE /api/households/:householdId/invites/:inviteId` (owner only) revokes a link | Given an invite, when the owner deletes it, then 204 and its token no longer previews or joins (404); an unknown ID answers 404 |
| R6 | A member who is not the owner cannot create, list or revoke | Given a plain member, when they call R1, R4 or R5, then 403 and nothing changes |
| R7 | `GET /api/invites/:token` (signed in, any user) previews the household | Given a valid token, then 200 with `{ householdName, invitedBy, expiresAt, alreadyMember }` and no household ID or member list |
| R8 | A malformed, unknown or revoked token answers 404; an expired one 410 | Given a 10-character token, then 404 before any Firestore read; given an expired invite, then 410 |
| R9 | `POST /api/invites/:token/accept` joins in one transaction | Given a valid token and a user with a profile, then 200 `{ householdId }`; the household's `members[uid]` is `{ name, role: "member" }`, `memberIds` contains the uid and the profile's `householdIds` ends with the household ID |
| R10 | Joining is idempotent for an existing member | Given a member, when they accept, then 200 with the same body and the household and profile are unchanged (their role stays) |
| R11 | At most 10 members per household | Given a household with 10 members, when an 11th user accepts, then 409 and nothing is written |
| R12 | A link stays usable by several people until it expires or is revoked | Given one token, when two users accept, then both are members |
| R13 | Every route needs a signed-in user | Given no bearer token, when any route above is called, then 401 |

## Out of scope

- Any web UI: sharing, QR code, e-mail, the join page (`invites-ui`).
- Leaving, removing a member, transferring ownership (`members-manage-api`, `members-manage-ui`).
- Switching between households and a household list route (`household-switcher`).
- Sending e-mail from the server (the UI will use the Web Share API or `mailto:`).
- Rate limiting of token guesses (2^256 tokens make guessing impractical).
- Stale member names after a profile rename (TD-auth-api-F1), moved to `members-manage-api`.
- Deleting expired invite documents (they are ignored when read).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Random token, SHA-256 hash stored in Firestore | a database read never yields a working link; revocation and listing are plain document operations | one lookup per use | chosen |
| Signed JWT invite (stateless) | no storage | cannot be revoked or listed without a store | rejected |
| Plain token stored | simpler | a leaked database is a set of working links | rejected |
| Multi-use link until expiry | one link or QR code for the whole family | a forwarded link admits others until revoked; mitigated by the member cap and revocation | chosen (user) |
| Single-use link | safer when forwarded | one link per invitee | rejected (user) |
| Owner-only invites (`requireRole`, D58) | matches the brief's roles; existing middleware | members must ask the owner | chosen (user) |
| Fixed 7-day expiry | common default; nothing to validate | no choice for the owner | chosen (user) |

Sources:

- https://encore.dev/articles/team-invitations-backend
- https://nhimg.org/magic-link-email-otp-guide
- https://www.convex.dev/components/convex-invite
- https://www.npmjs.com/package/qrcode (for `invites-ui`: `qrcode` 1.5.4; `vue-qrcode` 2.2.2 unchanged since January 2024)

## Constraints and assumptions

- Node `crypto` (`randomBytes`, `createHash`) only: no new dependency.
- Routes follow D44's order (401, then 404, then 403) and D58's `requireRole("owner")`; writes run in one transaction, reads first (DATA-5).
- The member's `name` is the token's name, else its e-mail, as for the owner at create (D54).
- A user without a profile cannot join (409, as in D54).
- Firestore rules stay deny-all for invites: only the API reads them.

## Impact

- Code areas touched: `api/src/routes/` (household invite routes, a new `/api/invites` router), `api/src/db/` (invite storage, join transaction), `api/src/validation/` (token format), `api/src/app.js`.
- Blast radius: medium; joining changes `members` and `memberIds`, which every household route and the Firestore rules (D122) rely on.
- Increment budget: fits (about 200 production lines in 5–6 files, no dependency).

## Split and placeholders

This task is the first slice of roadmap item 37. The rest becomes follow-ups (below); no placeholder is needed, as nothing existing depends on the missing parts.

## Follow-ups

- invites-ui: Settings section to create, copy, share (Web Share, `mailto:`), show as QR code and revoke links; a `/join/:token` page with preview and Join.
- members-manage-api: leave, remove a member, transfer ownership (owner rules), with TD-auth-api-F1.
- members-manage-ui: the members list in Settings with those actions.
- household-switcher: `GET /api/households` with names and a switcher in the navigation (replaces D83's "newest household").

## Open questions

- None
