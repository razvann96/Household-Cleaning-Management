---
task: account-delete-api
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: account-delete-api
roadmap_item: new        # follow-up account-delete-api (from account-data-export)
---

# Scope: Delete my account (API)

## Goal

A signed-in user can erase their account through the API (GDPR Art. 17): households only they belong to are deleted, they leave the shared ones with their records there anonymized, and their profile, devices, invites and Firebase Auth user are removed. The Settings UI follows in `account-data-ui`.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `DELETE /api/me` needs a recent sign-in: the token's `auth_time` at most 5 minutes old | Given a token whose `auth_time` is 6 minutes old, when the user calls it, then 403 "Recent sign-in required" and nothing changes. |
| R2 | A household whose only member is the caller is deleted whole: subcollections and completion photos included | Given a sole-member household with chores, completions, stats and a photo, when the user deletes their account, then 204 and the household document, its subcollections and its Storage objects are gone. |
| R3 | In a shared household the caller leaves with the existing leave rules (chores to the pool, ownership to the next member in `memberIds`) | Given owner A and member B, when A deletes their account, then B is owner, A is not a member and A's chores have `assignee: null`. |
| R4 | In a shared household the caller's completions stay, anonymized, with their photos | When R3 runs, then every completion that had `by.uid` A has `by: { uid: null, name: null }` and keeps its other fields and photo. |
| R5 | In a shared household the caller's stats minutes are removed | When R3 runs, then no `stats` document of that household holds a `minutes` entry for A; B's minutes stay unchanged. |
| R6 | Every invite the caller created is deleted, in any household | Given invites created by A in a current and in a left household, when A deletes their account, then none of them exist. |
| R7 | The profile with its push subscriptions is deleted, then the Firebase Auth user | When the delete succeeds, then `users/A`, its `pushSubscriptions` and the Auth user A do not exist. |
| R8 | The delete is retry-safe: households first, then the profile, then the Auth user, and each step skips what is already gone | Given a first call that stopped after the households, when the user calls it again, then 204 and the rest is removed; a missing profile or Auth user is not an error. |
| R9 | Undo of an anonymized completion removes it and restores the chore, but leaves the stats alone | Given an anonymized completion with minutes, when a member undoes it, then 204 and no `stats` document gains a `null` or other entry. |

## Out of scope

- The web UI (confirmation, fresh sign-in, "Former member" in History): follow-up `account-data-ui`.
- Completions and stats minutes in households the caller had already left: they keep the name (user's choice; recorded as a known issue).
- Invites created by other people in a deleted household (the accept route already answers for a missing household); refreshing `members[uid].name` (`member-name-refresh`).
- Closing the window in which an older ID token (valid up to 1 hour) can recreate an empty profile with `PUT /api/me`: accepted limit.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Own route with the Admin SDK (`recursiveDelete`, `bucket.deleteFiles({ prefix })`, `auth.deleteUser`), reusing `removeMember` | No new dependency; anonymize and transfer rules; testable on the emulators | More code than an extension | chosen |
| Firebase "Delete User Data" extension | Ready-made | Needs Cloud Functions; deletes, cannot anonymize or transfer ownership | rejected |
| Collection-group search for left households' records | Fuller erasure | Needs index overrides, more code | rejected (user's choice) |
| Recent sign-in check on `auth_time` (5 min) | Protects against an old or stolen session; Firebase's own pattern for sensitive actions | The UI must re-authenticate first | chosen |
| Forbid undo of anonymized completions | Keeps history | A new error case for members | rejected |

Sources:

- https://gdpr-info.eu/art-17-gdpr/
- https://firebase.google.com/docs/auth/admin/manage-users#delete_a_user
- https://firebase.google.com/docs/reference/admin/node/firebase-admin.auth.decodedidtoken
- https://firebase.google.com/docs/firestore/solutions/delete-collections
- https://cloud.google.com/nodejs/docs/reference/storage/latest/storage/bucket
- https://firebase.google.com/docs/extensions/official/delete-user-data

## Constraints and assumptions

- Firebase Admin SDK, Firestore and Storage already used; no new dependency. Tests run on the Firestore, Auth and Storage emulators.
- At most 10 households per user and 10 members per household (`MAX_OWNED`, `MAX_MEMBERS`); completions are anonymized in batches of at most 500 (`MAX_BATCH`) with the existing `by.uid` index.
- Each household is handled in its own steps, not one transaction across households: a retry finishes what remains (R8).

## Impact

- Code areas touched: `api/src/middleware/auth.js` (`auth_time`), `api/src/routes/me.js`, `api/src/db/households.js`, `api/src/db/users.js`, `api/src/db/invites.js`, `api/src/db/photos.js`, `api/src/app.js` (wiring)
- Blast radius: medium: deletes data across collections, Storage and Auth; limited to the caller's own account and guarded by R1.
- Increment budget: fits (about 200 lines, 7 files, no dependency).

## Split and placeholders

Not needed; the UI was already split off to `account-data-ui`.

## Follow-ups

- account-data-ui (exists): Settings "Your data" with the export download and this delete.

## Open questions

- None
