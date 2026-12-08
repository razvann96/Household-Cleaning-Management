---
task: household-invites
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Household invite links (API)

## Summary

A new top-level `invites` collection holds one document per link: the household ID, the SHA-256 hash of a random token, the creator and two dates. The owner creates, lists and revokes links under `/api/households/:householdId/invites` (in the households router, behind `requireMember` and `requireRole("owner")`, D58); any signed-in user previews and accepts a link through a new `/api/invites` router. Accepting runs one transaction over the invite, the household and the profile (DATA-5). The request log redacts invite tokens (SEC-10).

## Context

- `api/src/routes/households.js`: `requireMember` (private) and the `router.param` handlers give 401 → 404 → 403 (D44); `requireRole("owner")` as on `PATCH /:householdId`; the owner's member entry is `{ name: userName ?? email, role: "owner" }` (D54).
- `api/src/db/users.js`: `readProfileInTransaction` and `linkHouseholdInTransaction` (`arrayUnion`, so the ID is appended at the end) are the pattern for helpers used by another store's transaction (DATA-1).
- `api/src/db/households.js` (796 lines): `toHousehold` keeps `memberIds` inside the module; `MAX_OWNED` and the 409 conflict pattern; `FieldPath` already imported.
- `api/src/app.js`: `morgan("dev")` logs `:url`, which would contain the token of `/api/invites/:token`; store and `now` seams for tests.
- `api/src/dates.js`: `DAY_MS`.
- Indexes: the emulator does not enforce them (`docs/ARCHITECTURE.md`, `firestore.indexes.json` row). Every query here is one equality on a top-level collection, served by the automatic single-field index; ranges and order run in memory.
- `firestore.rules`: no `match` for `invites`, so browsers are denied by default (D122); no change.
- TD-auth-api-F1 names `household-invites` as its remover; the scope moved it to `members-manage-api` (task-doc-updates changes the row).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/invites.js` | create | pure helpers: `createToken`, `hashToken`, `TOKEN_PATTERN`, `INVITE_DAYS`, `redactInviteUrl` |
| 2 | `api/src/db/invites.js` | create | `createInviteStore(projectId)`: create, list, delete, preview, accept |
| 3 | `api/src/db/households.js` | modify | `MAX_MEMBERS`; `readHouseholdInTransaction`, `addMemberInTransaction` |
| 4 | `api/src/routes/invites.js` | create | `createInvitesRouter({ inviteStore })`: `GET /:token`, `POST /:token/accept` |
| 5 | `api/src/routes/households.js` | modify | `inviteStore` option; `inviteId` param; the three owner routes |
| 6 | `api/src/app.js` | modify | `inviteStore` option, mount `/api/invites`, redacted log format |
| 7 | `api/test/invites-api.test.js` | create | tests T1–T13 |

## Steps

### Step 1. Pure helpers (`api/src/invites.js`)

`INVITE_DAYS = 7`; `TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/` (32 bytes in base64url, R2); `hashToken(token)` → SHA-256 hex; `createToken()` → `{ token, tokenHash }`; `redactInviteUrl(url)`. Node `crypto` only.

```javascript
import { createHash, randomBytes } from "node:crypto";

export const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex");

// 256 bits from the CSPRNG; only the hash is stored, so a database read never yields a working link.
export function createToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token) };
}

// The token is a secret in the path; the request log must not contain it (SEC-10).
// Case-insensitive, like Express routing: /API/Invites/<token> reaches the router too.
export const redactInviteUrl = (url) =>
  url.replace(/^(\/api\/invites\/)[^/?#]+/i, "$1:token");
```

Keeping the matched prefix (`$1`) logs the URL as requested, with only the token replaced.

### Step 2. Household helpers (`api/src/db/households.js`)

- `export const MAX_MEMBERS = 10;` next to `MAX_OWNED`.
- `readHouseholdInTransaction(tx, projectId, householdId)` → the stored data (with `memberIds`) or `null`; only the invite store calls it, and it never returns this data to a route.
- `addMemberInTransaction(tx, projectId, householdId, uid, member)`: `tx.update(ref, new FieldPath("members", uid), member, "memberIds", FieldValue.arrayUnion(uid))`. Using `FieldPath` instead of a dotted string means a uid is never read as a path.
- Both helpers sit at module level, like the ones in `users.js`, and use a private `householdRef(projectId, id)`.

### Step 3. Invite store (`api/src/db/invites.js`)

Collection `invites`, auto-IDs (an ID is never the hash, R4). Private `toInvite(id, data)` → `{ id, createdBy, createdAt, expiresAt }` (ISO dates, explicit pick, API-9). Private `byHash(hash)` = `where("tokenHash", "==", hash).limit(1)`. `MAX_INVITES = 10`. Every method takes `now` (a Date) from the route.

| Method | Behaviour | Returns |
| --- | --- | --- |
| `createInvite({ householdId, createdBy, tokenHash, now })` | transaction: `tx.get(where("householdId","==",h).select("expiresAt"))`, count `expiresAt.toMillis() > now.getTime()`; ≥ 10 → conflict; else `tx.create(ref, { householdId, tokenHash, createdBy, createdAt: now, expiresAt: now + INVITE_DAYS × DAY_MS })` | `{ conflict: "limit" }` or `{ invite }` |
| `listInvites(householdId, now)` | the same equality query; keep `expiresAt.toMillis() > now.getTime()`; sort `createdAt` desc in memory | records |
| `deleteInvite(householdId, inviteId)` | transaction: get the doc; missing or another `householdId` → `null`; else delete | `null` or `{ deleted: true }` |
| `previewInvite({ tokenHash, uid, now })` | two plain reads, invite by hash, then the household (the preview needs no consistency) | `null`, `{ expired: true }` or `{ preview: { householdName, invitedBy, expiresAt, alreadyMember } }` |
| `acceptInvite({ tokenHash, uid, name, now })` | below | `null`, `{ expired: true }`, `{ conflict: "profile" \| "limit" }` or `{ householdId }` |

The accept transaction: every read before any write (DATA-5), and the membership check before the profile and cap checks, so a member of a full household still gets 200 (R10):

```javascript
return db.runTransaction(async (tx) => {
  const [invite] = (await tx.get(byHash(tokenHash))).docs;
  if (!invite) return null; // unknown or revoked
  if (invite.get("expiresAt").toMillis() <= now.getTime()) return { expired: true };
  const householdId = invite.get("householdId");
  const household = await readHouseholdInTransaction(tx, projectId, householdId);
  if (!household) return null; // the household is gone
  if (household.memberIds.includes(uid)) return { householdId }; // R10: no write
  const profile = await readProfileInTransaction(tx, projectId, uid);
  if (!profile) return { conflict: "profile" };
  if (household.memberIds.length >= MAX_MEMBERS) return { conflict: "limit" };
  addMemberInTransaction(tx, projectId, householdId, uid, { name, role: "member" });
  linkHouseholdInTransaction(tx, projectId, uid, householdId);
  return { householdId };
});
```

The invite is not deleted: a link stays usable until it expires or is revoked (R12). Two parallel accepts that both pass the cap conflict on the household document, and Firestore retries one of them, so the cap holds.

### Step 4. Owner routes (`api/src/routes/households.js`)

- Export `CONFLICTS` (used by the invites router for the 409 `profile` message, one source for the string).
- Add `inviteStore` to `createHouseholdsRouter`'s options. Add `router.param("inviteId")`, which answers 404 `Invite not found` when `ID_PATTERN` fails (it runs after `requireMember`, SEC-9).
- `POST /:householdId/invites`, `requireRole("owner")`, no body: `createToken()`, then `createInvite` with `createdBy: { uid, name: res.locals.household.members[uid].name }` and `now()`. A conflict answers 409 `A household has at most 10 active invites`. Success answers 201 with `Location: /api/households/:h/invites/:id` (the DELETE address; there is no GET for one invite) and `{ id, token, expiresAt }`.
- `GET /:householdId/invites`, `requireRole("owner")`: 200 with `listInvites(h, now())`.
- `DELETE /:householdId/invites/:inviteId`, `requireRole("owner")`: `null` answers 404 `Invite not found`, else 204.

### Step 5. Invites router (`api/src/routes/invites.js`)

- `router.param("token")`: `TOKEN_PATTERN` fails → 404 `Invite not found` before any store call (R8).
- `GET /:token`: `previewInvite({ tokenHash: hashToken(token), uid, now: now() })`. `null` → 404; `expired` → 410 `This invite has expired`; else 200 with `preview`.
- `POST /:token/accept`: `acceptInvite({ ..., name: req.user.name ?? req.user.email })` (D54). `null` → 404, `expired` → 410, `conflict` → 409 with `INVITE_CONFLICTS` (`profile`: `CONFLICTS.profile` imported from `routes/households.js`; `limit`: `A household has at most 10 members`), else 200 `{ householdId }`.
- The factory takes `{ inviteStore, now }`.

### Step 6. App (`api/src/app.js`)

- New option `inviteStore = createInviteStore(firebaseProjectId)`, passed to both routers.
- `app.use("/api/invites", requireAuth, createInvitesRouter({ inviteStore, now }))`, after `/api/households`.
- Logging: `morgan.token("safe-url", (req) => redactInviteUrl(req.originalUrl))`, and `morgan(":method :safe-url :status :response-time ms - :res[content-length]")`, the `dev` fields without colour.

### Step 7. Tests, then lint and test (commands below).

## Interfaces and data

| Method and path | Who | Request | Responses |
| --- | --- | --- | --- |
| `POST /api/households/:householdId/invites` | owner | none (body ignored) | 201 `{ id, token, expiresAt }` + `Location`; 401, 404, 403, 409 |
| `GET /api/households/:householdId/invites` | owner | none | 200 `[{ id, createdBy: { uid, name }, createdAt, expiresAt }]`, newest first; 401, 404, 403 |
| `DELETE /api/households/:householdId/invites/:inviteId` | owner | none | 204; 401, 404 (household or invite), 403 |
| `GET /api/invites/:token` | any signed-in user | none | 200 `{ householdName, invitedBy, expiresAt, alreadyMember }` (`invitedBy` = the creator's member name); 401, 404, 410 |
| `POST /api/invites/:token/accept` | signed-in user | none | 200 `{ householdId }`; 401, 404, 409, 410 |

- 410 (not in API-3's table) and the `/accept` sub-path (against API-1's preference for nouns) come from the confirmed scope (R8, R9).
- New collection `invites/{inviteId}` (auto-ID): `householdId`, `tokenHash` (SHA-256 hex, never returned), `createdBy: { uid, name }` (a copy of the creator's member entry, DATA-3), `createdAt`, `expiresAt` (Timestamps). Browsers are denied by the existing rules.
- Household: the accept adds `members[uid] = { name, role: "member" }` and the uid to `memberIds`.
- Configuration: no change. Dependencies: none (`node:crypto`).

## Tests

All tests are in `api/test/invites-api.test.js`, with their own uids, households and invites (TEST-4). The app is built with `now: () => NOW`. Expired, full and over-cap fixtures are written straight to Firestore, with tokens whose hash comes from `hashToken`. Every 403 and 409 test checks that nothing was written: the invite count, or the household and profile compared before and after.

| ID | Checks | Requirement | New / existing |
| --- | --- | --- | --- |
| T1 | owner POST twice: 201, `Location`, tokens match `TOKEN_PATTERN` and differ, `expiresAt` = NOW + 7 days; the stored document has `tokenHash` = SHA-256 of the token and no field holding the token | R1, R2 | new |
| T2 | with 10 active invites (plus 1 expired, which does not count), POST → 409 and still 11 documents | R3 | new |
| T3 | with two active invites and one expired: GET lists the two, newest first, with exactly `id`, `createdBy`, `createdAt`, `expiresAt` | R4 | new |
| T4 | DELETE → 204, then the token previews 404 and accepts 404; an unknown invite ID → 404 | R5 | new |
| T5 | a plain member's POST, GET and DELETE → 403; the invite count is unchanged | R6 | new |
| T6 | preview by a non-member → 200 with exactly the four keys, `alreadyMember: false`; by the owner → `true` | R7 | new |
| T7 | a 10-character token → 404 on GET and accept, with an `inviteStore` whose methods throw (no read); an expired invite → 410 on GET and accept | R8 | new |
| T8 | two users accept one token → 200 `{ householdId }` each; `members[uid]` = `{ name, role: "member" }`, `memberIds` has both, each profile's `householdIds` ends with the ID | R9, R12 | new |
| T9 | an existing member and the owner accept → 200; the household and both profiles are unchanged (the owner stays `owner`) | R10 | new |
| T10 | a household with 10 members: an 11th user accepts → 409 and nothing changes | R11 | new |
| T11 | a user without a profile → 409 and nothing changes; an invite whose household was deleted → 404 | R9 (constraints) | new |
| T12 | no bearer token on each of the five routes → 401 | R13 | new |
| T13 | `redactInviteUrl("/api/invites/abc?x=1")` → `/api/invites/:token?x=1`; `"/API/Invites/abc/accept"` → `/API/Invites/:token/accept`; other URLs (`/api/households/x`) are unchanged | SEC-10 | new |

Existing tests: the whole API suite runs again. `households-write.test.js` and `app.test.js` build the app without `inviteStore`, so they use the default. No existing test changes (TEST-7).

Commands: `npm --prefix api test` and `npm --prefix api run lint` (the web side does not change). Manual check: start the API with `npm --prefix api run dev`, `POST` an invite with curl, then `GET /api/invites/<token>`. The API terminal shows `/api/invites/:token`, never the token.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | nothing existing depends on the parts left out (see the scope's follow-ups) | — |

Expired invite documents are left in place (out of scope) and are filtered in memory when read. They can accumulate slowly, so the list and cap queries read every invite of the household. A cleanup is a follow-up only if this ever matters.

## Size

- Production code: about 260 changed lines in 6 files (`invites.js` ~25, `db/invites.js` ~110, `db/households.js` ~20, `routes/invites.js` ~50, `routes/households.js` ~45, `app.js` ~10); new runtime dependencies: none.
- Increment budget: fits.

## Risks

- **Joining changes `memberIds`, which every household route and the Firestore rules (D122) read.** Mitigation: one transaction, `arrayUnion`, and T8 checks the stored shape.
- **Query shapes are not checked by the emulator.** Mitigation: only single equalities on a top-level collection. This is checked in review against the Firestore index docs.
- **The custom morgan format changes the dev log's look (no colours).** Mitigation: the same fields; T13 covers the redaction.

## Changes since the previous version

| Change | Reason |
| --- | --- |
| `redactInviteUrl` matches case-insensitively and keeps the matched prefix; T13 adds `/API/Invites/abc/accept` | C1 |
| `previewInvite` uses two plain reads; the read-only transaction risk is removed | suggestion |
| `CONFLICTS` exported from `routes/households.js` and reused for the 409 `profile` message | suggestion |
| Expiry comparisons use `toMillis()` / `getTime()` | suggestion |
| The wrong D116 citation is replaced by the `firestore.indexes.json` row | suggestion |
