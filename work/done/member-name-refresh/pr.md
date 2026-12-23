---
task: member-name-refresh
artifact: pr
branch: member-name-refresh
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/80
---

# feat(me): refresh the member name in households on sign-in

## Summary

After a user changes their Google name, the next sign-in (`PUT /api/me`) also refreshes the name other members see in each of the user's households (Settings → Members, the owner's Leave dialog). Before, only the profile was refreshed and households kept the name copied at join time (TD-auth-api-F1). The name follows the join rule: the token's name, else its e-mail.

## Changes

- `api/src/db/households.js`: new `refreshMemberNameInTransaction(tx, projectId, uid, householdIds, name)`; reads all households first, then writes only `members.<uid>.name` where the caller is still in `memberIds` and the copy differs (role untouched).
- `api/src/db/users.js`: `upsertProfile` calls the helper in the existing-profile branch, in the same transaction as the profile refresh.
- `api/test/me-member-name.test.js`: T1 (several households, stale household skipped, deleted household does not fail sign-in), T2 (e-mail fallback), T3 (unchanged name causes no write).
- Not changed: completions (`by.name`), invites (`createdBy.name`), the web app.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix api run lint && npm --prefix web run lint
```

Manual: sign in, create or join a household, change the account name in the Auth emulator (`updateUser`), call `PUT /api/me` again; `GET /api/households/:id` shows the new name under `members` (E1–E5 in `test-report.md` all pass).

Known unrelated failure: `api/test/health-ready.test.js` "returns 200 with status ready" fails on `main` too when the machine cannot reach the GCE metadata server. The web unit suite can time out under the full parallel run (`householdExit.spec.js`, `sessionExit.spec.js`); `web/` is unchanged.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None. TD-auth-api-F1 is resolved by this task.

## Follow-ups

- None
