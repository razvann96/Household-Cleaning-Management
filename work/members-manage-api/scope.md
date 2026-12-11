---
task: members-manage-api
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: members-manage-api
roadmap_item: new
---

# Scope: Leave a household, remove a member, transfer ownership (API)

## Goal

A member can leave a household, the owner can remove a member and hand ownership to another member, through the API; the leaver loses access at once and their profile no longer points at the household (closes KI-household-switcher-1).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `DELETE /api/households/:householdId/members/:uid` with the caller's own uid: the caller leaves | Given a non-owner member, when they call it with their uid, then 204, the household's `members` and `memberIds` no longer hold them and `GET /api/households/:id` by them answers 403. |
| R2 | The same route with another member's uid: the owner removes that member | Given the owner and a member B, when the owner calls it with B's uid, then 204 and B is no longer a member. |
| R3 | Only the owner removes others | Given a non-owner member, when they call it with another member's uid, then 403 and nothing changes. |
| R4 | An unknown uid answers 404 | Given the owner, when they call it with a uid that is not a member, then 404 and nothing changes. |
| R5 | The leaver's or removed member's profile is unlinked in the same transaction | When R1 or R2 succeeds, then that user's `householdIds` no longer lists the household and `currentHouseholdId` is removed if it was that household (it then resolves to the newest remaining one). |
| R6 | Their assigned chores go to the shared pool | When R1 or R2 succeeds, then every chore of the household whose `assignee` was that uid has `assignee: null`; completions and stats minutes stay unchanged. |
| R7 | An owner who leaves passes ownership to the next member in `memberIds` | Given owner A and members B, C (in that order), when A leaves, then 204, B is `role: "owner"` and the household's `ownerId` is B. |
| R8 | A sole member cannot leave | Given an owner who is the only member, when they call R1, then 409 and nothing changes. |
| R9 | `PATCH /api/households/:householdId` accepts `ownerId` (owner only, as today) | Given the owner A and a member B, when A sends `{ ownerId: B }`, then 200, B is owner (role and `ownerId`) and A is `role: "member"`. |
| R10 | `ownerId` must name another current member | When the owner sends an `ownerId` that is not a member (or not a string), then 400 with `fields.ownerId` and nothing changes; their own uid is a no-op 200. |

## Out of scope

- The web UI (follow-up `members-manage-ui`).
- Deleting a household; account deletion (`account-delete-api`).
- Refreshing `members[uid].name` copies on a profile rename (TD-auth-api-F1, moved to follow-up `member-name-refresh`).
- Revoking invites on ownership transfer: existing links stay valid until they expire.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Owner leaving: auto-transfer to the next member in `memberIds`; sole member 409 | the same rule `account-delete-api` plans, reusable; no dead end | the heir is chosen by join order | chosen (user) |
| Owner must transfer first (409) | explicit | an extra step; account deletion still needs auto-transfer | rejected |
| Sole owner leaving deletes the household | no orphan | recursive delete and photos: too large here | rejected |
| Transfer via `PATCH /households/:id` `{ ownerId }` | reuses the owner-only route and its parser | the PATCH body grows a third field | chosen (user) |
| Transfer via `PUT .../owner` | its own resource | a new route and parser | rejected |
| Removed member's chores to the pool | nothing left unassigned to a non-member | — | chosen (user) |
| One `DELETE .../members/:uid` for leave and remove | one route, REST noun (API-1) | the role check depends on the uid | chosen |
| All writes in one Firestore transaction (household, chores, profile) | atomic (DATA-5); at most 400 chores + 2 writes, under the 500 limit | reads the assigned chores in the transaction | chosen |

Sources:

- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://docs.cloud.google.com/firestore/docs/samples/firestore-data-set-array-operations
- https://googleapis.dev/nodejs/firestore/2.5.0/field-value.js.html

## Constraints and assumptions

- `firebase-admin` 14.5, Express 5; tests in the Firestore and Auth emulators (`node:test`).
- Order of checks D44: 401, 404 (household), 403 (not a member / not owner), then 404 (unknown member uid), 409.
- `firestore.rules` read `memberIds`, so a removed member's live listeners lose access with no rules change.
- `FieldValue.delete()` for the `members.<uid>` key and `arrayRemove` for `memberIds` and `householdIds`; to be confirmed in the emulator during development.

## Impact

- Code areas touched: `api/src/routes/households.js`, `api/src/db/households.js` (or a new `db/members.js`), `api/src/validation/households.js`, `api/src/db/users.js` (unlink helper), tests.
- Blast radius: medium: membership drives every household route's access check.
- Increment budget: fits (estimated ~150–200 production lines, 4–5 files, no new dependency).

## Split and placeholders

None needed: the UI is a separate follow-up and the API works on its own.

## Follow-ups

- member-name-refresh: TD-auth-api-F1, refresh `members[uid].name` in all the user's households when the display name changes.
- members-manage-ui: unchanged (members list in Settings with leave, remove and transfer).

## Open questions

- None
