---
task: member-name-refresh
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: member-name-refresh
roadmap_item: new
---

# Scope: Refresh a member's name in their households

## Goal

After a user changes their Google name, their next sign-in also refreshes the name the other members see in each of the user's households (Settings → Members, the owner's Leave dialog). Today only the profile is refreshed, and the households keep the name copied at join time (TD-auth-api-F1).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `PUT /api/me` updates `members[uid].name` in every household of the profile's `householdIds` that still lists the caller, in the same transaction as the profile refresh | Given a member of two households whose token name changed, when they call `PUT /api/me`, then both households' `members[uid].name` equal the new name and `role` is unchanged |
| R2 | The new name follows the join rule: the token's name, else its e-mail | Given a token without a name, when `PUT /api/me` runs, then `members[uid].name` equals the token's e-mail |
| R3 | A household that no longer lists the caller (stale `householdIds` entry) is not written | Given a user removed from a household still in their `householdIds`, when they call `PUT /api/me`, then that household's `members` map is unchanged and does not gain the caller |
| R4 | A household whose copy already equals the new name is not written | Given a household whose `members[uid].name` already equals the name, when `PUT /api/me` runs, then its `updateTime` is unchanged |

## Out of scope

- Name copies in completions (`by.name`) and invites (`createdBy.name`): snapshots of the name at the time of writing, unchanged.
- A rename inside the app (the name comes only from the Google token, SEC-2).
- Household-specific names; `member-name-refresh` replaces them as the closing option for TD-auth-api-F1.
- Any web change: the web app already shows `members[uid].name` from the API.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Refresh in the `upsertProfile` transaction (reads ≤ 10 households, user's cap) | atomic with the profile (DATA-5); no new infrastructure | a few more reads at each sign-in | chosen |
| Batched write after the profile transaction | simple | not atomic; a crash leaves stale copies | rejected |
| Firestore trigger (Cloud Functions) on `users/{uid}` | decoupled | new runtime and deployment, not in the stack | rejected |
| Record `members[uid].name` as a household-specific name | no code | names drift from Google forever | rejected (user's choice) |
| Also rewrite completions and invites | consistent everywhere | thousands of writes, past transaction limits and the budget | rejected (user's choice) |

Sources:

- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://docs.cloud.google.com/firestore/quotas
- https://firebase.google.com/docs/firestore/best-practices

## Constraints and assumptions

- A user belongs to at most 10 households, so the transaction reads and writes at most 11 documents.
- Membership is checked with `memberIds` (never `members[uid]`, see `api/src/db/households.js:249`); the users store keeps to the users collection through a helper of the households store (DATA-1).
- Reads come before writes in a Firestore transaction.

## Impact

- Code areas touched: `api/src/db/users.js` (`upsertProfile`), `api/src/db/households.js` (an in-transaction helper), API tests for `PUT /api/me`.
- Blast radius: low to medium; every sign-in passes through `PUT /api/me`, but the change only adds conditional writes to member names.
- Increment budget: fits (about 40–60 production lines, 2–3 files, no dependency).

## Split and placeholders

Not needed.

## Follow-ups

- None

## Open questions

- None
