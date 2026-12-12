---
task: account-delete-api
artifact: pr
branch: account-delete-api
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/62
---

# feat(account): add DELETE /api/me to erase the caller's account

## Summary

A signed-in user can erase their account through the API (GDPR Art. 17), after a sign-in at most 5 minutes old. Households where they are the only member are deleted whole, with their completion photos. In shared households they leave under the existing leave rules, and their completions stay there with the author removed. Their invites, profile, push subscriptions and Firebase Auth user are deleted. A retry finishes a run that stopped partway. The Settings UI follows in `account-data-ui`.

## Changes

- `api/src/middleware/auth.js`: `req.user.authTime` from the token's `auth_time`.
- `api/src/routes/me.js`: `DELETE /api/me`: a recent-sign-in check (403 "Recent sign-in required"), then in order: the caller's invites, each household in the profile (`eraseFromHousehold`), the profile, the Auth user. Each step skips what is already gone, so a retry continues where a failed run stopped.
- `api/src/db/households.js`: `deleteHousehold` (`recursiveDelete`), `anonymizeMember` (completions set to `by: { uid: null, name: null }` in pages of 500, the caller's stats minutes removed); `deleteCompletion` leaves the stats alone for an anonymized completion.
- `api/src/db/photos.js`: `removeHousehold` (every object under `households/<id>/`).
- `api/src/db/invites.js`: `deleteInvitesByCreator`.
- `api/src/db/users.js`: `deleteProfile` (with `pushSubscriptions`), `deleteAuthUser` (a missing user is not an error).
- `api/src/app.js`: passes `photoStore` to the me router.
- `api/test/me-delete.test.js`: tests T1–T6.

Production code: 7 files, +149 / -3 lines; no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual check against the emulators (with `FIREBASE_STORAGE_BUCKET` set, and the token from a sign-in at most 5 minutes old):

```bash
curl -X DELETE -H "Authorization: Bearer $(npm --prefix api run -s token -- demo-studio-1)" -i http://localhost:3000/api/me
```

It answers `204 No Content`, and the Emulator UI no longer shows `users/demo-studio-1`, its household or its Auth user. `test-report.md` lists 15 exploratory checks: a stale or missing `auth_time` (403), the delete of a shared household (ownership moves to the next member, completions are anonymized and keep their photos), undoing an anonymized completion, and the retry after a partial run.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- TD-account-delete-api-1: History shows an empty name for an anonymized completion (`web/src/components/HistoryRow.vue`); removed by `account-data-ui` ("Former member").

## Follow-ups

- account-data-ui: Settings "Your data" with the export download and this account delete.
