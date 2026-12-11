---
task: members-manage-api
artifact: pr
branch: members-manage-api
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/57
---

# feat(api): leave a household, remove a member and transfer ownership

## Summary

A member can leave a household, and the owner can remove a member or hand ownership to another member, through the API. The leaver loses access at once, their profile no longer points at the household and their chores go to the shared pool. Closes KI-household-switcher-1.

## Changes

- `DELETE /api/households/:householdId/members/:memberId` (`api/src/routes/households.js`): with the caller's own uid, the caller leaves; with another uid, the owner removes that member. Status order: 401, 404 (household), 403 (not a member, or not the owner when removing someone else), 404 `Member not found`, 409 (the only member cannot leave), else 204.
- `removeMember` (`api/src/db/households.js`): one Firestore transaction removes the member from `members` and `memberIds`, makes the first remaining member in `memberIds` owner when the owner leaves, sets `assignee: null` on the member's chores (completions and stats stay) and unlinks the household from their profile. All checks run on the transaction's snapshot; the uid becomes a path or document ID only after `memberIds.includes` succeeds.
- `unlinkHouseholdInTransaction` (`api/src/db/users.js`): removes the household from `householdIds` and deletes `currentHouseholdId` when it pointed there; the profile then resolves to the newest remaining household.
- `PATCH /api/households/:householdId` accepts `ownerId` (`api/src/validation/households.js`, `api/src/db/households.js`): owner only, the new owner must be a current member (else 400 with `fields.ownerId`); the two roles and `ownerId` swap in the update transaction, which rechecks the caller is still the owner (403). The caller's own uid is a no-op 200 that writes nothing.
- Tests: `api/test/members-api.test.js` (T1–T8: leave, remove, non-owner 403, unknown member 404, owner leaves, sole member 409, transfer, invalid `ownerId`). The existing PATCH tests pass unchanged.

Production code: 4 files, +180 / -14 lines; no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

There is no UI yet (follow-up `members-manage-ui`). Manual checks, as in `test-report.md`: inside `firebase emulators:exec`, seed the demo households, get tokens with `npm --prefix api run token`, start the API and send:

- `DELETE /api/households/demo-apartment/members/demo-apartment-3` as member 3: 204; their `GET` of the household is 403, their profile no longer lists it and their chores have `assignee: null`.
- The same route as member 2 for member 3: 403; as the owner for `nobody`: 404; as the sole member for themselves: 409.
- `PATCH /api/households/demo-apartment` as the owner with `{ "ownerId": "demo-apartment-2" }`: 200, roles swapped; with a non-member or a number: 400 `fields.ownerId`.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (API 251, web 364; 16 exploratory checks) |

## Tech debt

- None

Known limitations, to be recorded by task-doc-updates: an heir or a new owner can go above `MAX_OWNED`; a chore edit racing a removal can assign a chore to the removed uid; invites stay valid after a transfer or a leave.

## Follow-ups

- members-manage-ui: the members list in Settings with leave, remove and transfer.
- member-name-refresh: TD-auth-api-F1, refresh `members[uid].name` in all the user's households when the display name changes.
