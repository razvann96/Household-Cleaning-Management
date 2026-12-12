---
task: account-delete-api
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: account-delete-api

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `authTime` in `req.user`"

- Commit: `964a882` feat(auth): expose the token's auth_time on req.user
- Changes: `api/src/middleware/auth.js`: `req.user.authTime = decoded.auth_time` (seconds)
- Decisions: none
- Tests: none new; the whole API suite still passes (`upsertProfile` destructures only `uid`, `email`, `name`)
- Review focus: none beyond the one line
- Deviation from the plan: none

## Increment 2: plan step "2. Store methods"

- Commit: `18b3720` feat(account): add the store methods for the account delete
- Changes:
  - `api/src/db/households.js`: `deleteHousehold` (`recursiveDelete`), `anonymizeMember` (completions in pages of `MAX_BATCH`, then the stats minutes through a `FieldPath`); `deleteCompletion` reads and writes the stats only when `by?.uid` is set (R9)
  - `api/src/db/photos.js`: `removeHousehold` (`deleteFiles` with prefix `households/<id>/`)
  - `api/src/db/invites.js`: `deleteInvitesByCreator` (same paging, `batch.delete`); imports `MAX_BATCH`
  - `api/src/db/users.js`: `deleteProfile` (`recursiveDelete`, so `pushSubscriptions` go too), `deleteAuthUser` (ignores `auth/user-not-found`); imports `getAuthClient`
  - `api/test/me-delete.test.js`: new file with T5, T6
- Decisions: the paging loops and the stats update skip the commit of an empty batch (critique suggestion)
- Tests: T5 `deleteProfile` and `deleteAuthUser` resolve for a uid with neither profile nor Auth user; T6 an anonymized completion's undo gives 204, deletes it, restores the chore (`lastDoneAt`, `nextDueAt`) and leaves `stats/2026-12` exactly `{ minutes: { B: 30 } }`. T6's fixture lists both keys in `applied`: only applied keys are restored
- Review focus: the `do … while (docs.length === MAX_BATCH)` paging (updated/deleted documents leave the query); `FieldPath("minutes", uid)` with `doc.get` and `batch.update(ref, fieldPath, value)`
- Deviation from the plan: none

## Increment 3: plan steps "3. The route" and "4. Wiring"

- Commit: `ba25172` feat(account): add DELETE /api/me to erase the caller's account
- Changes:
  - `api/src/routes/me.js`: `RECENT_SIGN_IN_MS`, `router.delete("/")` (recent sign-in check, invites, households one by one, profile, Auth user), module function `eraseFromHousehold`; the router takes `photoStore`
  - `api/src/app.js`: passes `photoStore` to `createMeRouter`
  - `api/test/me-delete.test.js`: T1–T4, helpers `startApp`, `seedSole`, `authUserExists`
- Decisions: `eraseFromHousehold` counts `Object.keys(household.members)`: `toHousehold` does not expose `memberIds` (API-9); `removeMember`'s `conflict: "sole"` covers a mismatch
- Tests:
  - T1 an app whose `now` is 6 minutes ahead: 403 "Recent sign-in required"; profile, household, chore and Auth user remain
  - T2 sole member: 204; household document, `rooms`/`chores`/`completions`/`stats`, the photo object, the invite, the profile, its `pushSubscriptions` and the Auth user are gone; an object under `households/<id>x/` survives (the trailing slash)
  - T3 owner A, member B: 204; B is owner, `memberIds` `[B]`, A's chore `assignee: null`; A's completion has `by: { uid: null, name: null }` with photo, minutes, `doneAt` and its object kept; B's completion unchanged; stats `{ B: 20 }`; A's invites in this and in a left household gone; B's profile still lists the household
  - T4 `deleteProfile` throws once: first call 500 with the household already deleted and the profile kept; second call 204, profile and Auth user gone
- Review focus: the 403 check `!(age <= RECENT_SIGN_IN_MS)` (NaN when `auth_time` is missing); the fall-through in `eraseFromHousehold`, where a missing household listed in the profile leads to a prefix delete in Storage and a `recursiveDelete` (IDs come only from the server-written profile); the order anonymize → `removeMember` for shared households; the sequential loop (JS-7 exception, commented)
- Deviation from the plan: steps 3 and 4 are one commit, because the route cannot run without the wiring; the step 5 tests were written with the steps they test (T5, T6 in increment 2), as the skill asks

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 257 passed, 0 failed |
| lint: `npm --prefix api run lint` | no problems |

The first full run after increment 1 failed at file level in `test/invites-api.test.js` with no assertion output; it did not reproduce in the four later full runs. Cause unknown; that file is not touched by this task.

## Notes for testing

- Deleting a sole-member household needs `FIREBASE_STORAGE_BUCKET` and the Storage emulator; without the bucket the route answers 500.
- The token must come from a sign-in at most 5 minutes old (`npm --prefix api run -s token -- <uid>` signs in anew).
- After a successful delete the same token gets 401 on the emulator (`verifyIdToken` looks the user up), so check the result in the Emulator UI or with the Admin SDK, not with a second API call.
- The web is unchanged: History shows an empty name for an anonymized completion (TD-account-delete-api-1).
