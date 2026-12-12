---
task: account-delete-api
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Delete my account (API)

## Summary

A new `DELETE /api/me` in the me router erases the caller's account after a recent-sign-in check: their invites, then each household in the profile (a sole-member one deleted whole with its photos; a shared one left after the caller's completions are anonymized and their stats minutes removed), then the profile with its push subscriptions, then the Firebase Auth user. Every step skips what is already gone, so a retry finishes a failed run. The undo of a completion learns to skip the stats for an anonymized completion. New store methods keep all persistence in the stores (DATA-1); no new dependency.

## Context

- `api/src/middleware/auth.js`: `req.user` holds `uid`, `email`, `name` only; `decoded.auth_time` (seconds) is dropped.
- `api/src/routes/me.js`: `GET /export` is the model (profile first, explicit store calls); the router gets `now`, not `photoStore`.
- `api/src/db/households.js`: `removeMember(householdId, { uid, by })` already does R3 (heir = first other `memberIds` entry, chores to the pool, profile unlinked) in one transaction and answers `{ conflict: "sole" }` for a sole member; `deleteCompletion` writes `minutes[by.uid]`, which for `by.uid === null` would write the key `"null"` (R9); `replaceHousehold` already uses `db.recursiveDelete`; `MAX_BATCH = 500`.
- `api/src/db/invites.js`: `listInvitesByCreator` queries `createdBy.uid` (automatic single-field index).
- `api/src/db/photos.js`: objects at `households/<householdId>/completions/<completionId>/photo`; `getBucket` throws without `FIREBASE_STORAGE_BUCKET`.
- `api/src/db/users.js`: profile at `users/<uid>`, devices in `users/<uid>/pushSubscriptions`.
- `node_modules/firebase-admin/lib/auth/base-auth.js:121`: in emulator mode `verifyIdToken` also looks the user up, so after the Auth user is deleted the same token gets 401 there (tests must not rely on a second HTTP call after that step).
- Readers of `by`: `api/src/plan.js:121` and `web/src/calendarView.js:91` compare `by.uid` (null is safe); `web/src/components/HistoryRow.vue:26` shows `by.name`, which is empty for an anonymized row until `account-data-ui`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/middleware/auth.js` | modify | add `authTime` (`decoded.auth_time`) to `req.user` |
| 2 | `api/src/routes/me.js` | modify | `DELETE /` with the recent-sign-in check and the ordered erase; helper `eraseFromHousehold` |
| 3 | `api/src/db/households.js` | modify | `deleteHousehold`, `anonymizeMember`; R9 guard in `deleteCompletion` |
| 4 | `api/src/db/photos.js` | modify | `removeHousehold(householdId)`: every object under the household prefix |
| 5 | `api/src/db/invites.js` | modify | `deleteInvitesByCreator(uid)` |
| 6 | `api/src/db/users.js` | modify | `deleteProfile(uid)` (with subcollections), `deleteAuthUser(uid)` |
| 7 | `api/src/app.js` | modify | pass `photoStore` to `createMeRouter` |
| 8 | `api/test/me-delete.test.js` | create | T1–T6 |

## Steps

### Step 1. `authTime` in `req.user` (R1)

In `authenticate`, add `authTime: decoded.auth_time` to `req.user`. `PUT /api/me` spreads `req.user` into `upsertProfile`, which destructures only `uid`, `email`, `name`: nothing else changes.

### Step 2. Store methods

`photos.js`, `removeHousehold(householdId)`: `getBucket(...).deleteFiles({ prefix: \`households/${householdId}/\` })`. The trailing slash is required: without it `households/abc` also matches `households/abcd/...`. No matching object is not an error.

`households.js`:

- `deleteHousehold(householdId)`: `await getDb(projectId).recursiveDelete(household(householdId))` (the document and all subcollections, `stats` included; a missing document is not an error).
- `anonymizeMember(householdId, uid)`: the completions in pages of `MAX_BATCH`, then the stats minutes in one batch (one document per month: under 500 for 41 years). Not one transaction: each page is idempotent, so a retry continues (R8).

```javascript
async anonymizeMember(householdId, uid) {
  const db = getDb(projectId);
  const ref = household(householdId);
  // Updated documents leave the query, so each page reads the next ones (by.uid index, D-existing).
  const page = ref.collection("completions").where("by.uid", "==", uid).select().limit(MAX_BATCH);
  let docs;
  do {
    ({ docs } = await page.get());
    const batch = db.batch();
    docs.forEach((doc) => batch.update(doc.ref, { by: { uid: null, name: null } }));
    await batch.commit();
  } while (docs.length === MAX_BATCH);
  const minutes = new FieldPath("minutes", uid); // a FieldPath: a uid is never a dotted path
  const stats = await ref.collection("stats").select(minutes).get();
  const batch = db.batch();
  stats.docs
    .filter((doc) => doc.get(minutes) !== undefined)
    .forEach((doc) => batch.update(doc.ref, minutes, FieldValue.delete()));
  await batch.commit();
},
```

- `deleteCompletion` (R9): read and write the stats only for a known author; an anonymized completion keeps its delete and chore restore.

```javascript
const stats = minutes > 0 && by?.uid ? await tx.get(statsRef) : null;
```

`invites.js`, `deleteInvitesByCreator(uid)`: the same paging as `anonymizeMember` on `invites().where("createdBy.uid", "==", uid).select().limit(MAX_BATCH)`, with `batch.delete` (import `MAX_BATCH` from `households.js`, already imported for `MAX_MEMBERS`).

`users.js` (import `getAuthClient` from `firestore.js`, DATA-4):

```javascript
// The profile with its pushSubscriptions; a missing profile is not an error (R8).
async deleteProfile(uid) {
  await getDb(projectId).recursiveDelete(user(uid));
},
// After the profile (R8): without an Auth user the caller can no longer retry.
async deleteAuthUser(uid) {
  try {
    await getAuthClient(projectId).deleteUser(uid);
  } catch (error) {
    if (error.code !== "auth/user-not-found") throw error;
  }
},
```

### Step 3. The route (R1–R8)

In `me.js`, a constant `RECENT_SIGN_IN_MS = 5 * 60 * 1000` and `router.delete("/")`. The check runs before any read; a missing or non-numeric `auth_time` fails it. A missing profile is not 404 here (unlike the other `/me` routes): a retry after a run that stopped after the profile still deletes the Auth user (R8). Households are handled one after another, not with `Promise.all`: each `removeMember` transaction writes the same profile document, and parallel ones would contend (JS-7 exception, noted in a comment). Invites go first: a sole-member household's invites are all the caller's (invites are owner-only), so no one can join it while it is being deleted.

```javascript
router.delete("/", async (req, res) => {
  const { uid, authTime } = req.user;
  const age = now().getTime() - authTime * 1000;
  if (!(age <= RECENT_SIGN_IN_MS)) { // NaN (no auth_time) fails too
    return res.status(403).json({ error: "Recent sign-in required" });
  }
  await inviteStore.deleteInvitesByCreator(uid); // R6
  const profile = await userStore.getProfile(uid);
  for (const householdId of profile?.householdIds ?? []) {
    await eraseFromHousehold({ householdStore, photoStore }, householdId, uid);
  }
  await userStore.deleteProfile(uid); // R7, R8: households first, then the profile
  await userStore.deleteAuthUser(uid); // then the Auth user
  res.status(204).end();
});
```

`eraseFromHousehold` (module function, as `householdEntry`):

```javascript
// Gone (a retry after a partial delete) or sole member: delete it whole, objects first, so a
// failure leaves the household for the retry (R2, R8). Shared: anonymize first, leave last,
// because leaving unlinks the household from the profile and a retry would no longer see it (R3–R5).
async function eraseFromHousehold({ householdStore, photoStore }, householdId, uid) {
  const found = await householdStore.getMemberHousehold(householdId, uid);
  if (found && !found.isMember) return; // listed but already left: nothing of the caller to erase here
  if (found && Object.keys(found.household.members).length > 1) {
    await householdStore.anonymizeMember(householdId, uid);
    const result = await householdStore.removeMember(householdId, { uid, by: uid });
    if (!result?.conflict) return; // removed, or gone meanwhile
  } // the others left meanwhile ("sole"): delete it whole
  await photoStore.removeHousehold(householdId);
  await householdStore.deleteHousehold(householdId);
}
```

A missing household listed in the profile can only be the leftover of this delete (no other route deletes households, and leaving unlinks), so deleting its remaining subcollections and objects is safe.

### Step 4. Wiring

`app.js`: `createMeRouter({ userStore, householdStore, inviteStore, photoStore, now })`; `createMeRouter` takes `photoStore`. The account delete needs `FIREBASE_STORAGE_BUCKET` whenever a household is deleted whole (500 otherwise, as the photo routes); production sets it.

### Step 5. Tests, lint

Write `api/test/me-delete.test.js` (below), run the commands.

## Interfaces and data

`DELETE /api/me`, no body:

| Status | When | Body |
| --- | --- | --- |
| 204 | the account is erased (also when parts were already gone) | none |
| 401 | missing, invalid or expired token (existing `authenticate`) | `{ "error": "Authentication required" }` / `"Invalid or expired token"` |
| 403 | `auth_time` older than 5 minutes, or missing | `{ "error": "Recent sign-in required" }` |
| 500 | Firestore, Storage or Auth failure; a retry continues | `{ "error": "Internal server error" }` |

Data: an anonymized completion has `by: { uid: null, name: null }`; `stats/<YYYY-MM>.minutes` loses the caller's key. No new index (`by.uid` and `createdBy.uid` are already served), no new configuration, no new dependency. New store methods: `householdStore.deleteHousehold`, `householdStore.anonymizeMember`, `photoStore.removeHousehold`, `inviteStore.deleteInvitesByCreator`, `userStore.deleteProfile`, `userStore.deleteAuthUser`. Architecture: one decision (D207) for the erase order and the anonymized `by`, written by task-doc-updates.

## Tests

`api/test/me-delete.test.js`: TEST-2 setup with `storageBucket` as in `photos-api.test.js`; own uids and household IDs per test (`delete-<test>-a`), Auth users from `createTestUser`, tokens from `idTokenFor` (TEST-4, TEST-5). The fixtures are written with the Admin SDK, as in `me-export.test.js`.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/me-delete.test.js` | an app whose `now` is 6 minutes ahead: 403 "Recent sign-in required"; the profile, its household and the Auth user still exist | R1 | new |
| T2 | `api/test/me-delete.test.js` | sole member with a chore, a completion, a `stats` month, a photo object, a push subscription and an invite: 204; household document, its `rooms`/`chores`/`completions`/`stats` and the object are gone; the invite, `users/A`, its `pushSubscriptions` and the Auth user (`getUser` → `auth/user-not-found`) are gone | R2, R6, R7 | new |
| T3 | `api/test/me-delete.test.js` | owner A, member B; A's chore, a completion by A with a `photo` field and its object, a completion by B, a `stats` month with A and B; invites by A in this household and in one A already left: 204; B is owner, `memberIds` is `[B]`, A's chore has `assignee: null`; A's completion has `by: { uid: null, name: null }` with its other fields, photo field and object; B's completion unchanged; the stats month has no A key and B's minutes unchanged; both invites gone | R3, R4, R5, R6 | new |
| T4 | `api/test/me-delete.test.js` | an app whose `userStore` is the real one with `deleteProfile` throwing on its first call: first call 500, household already deleted; second call 204, profile and Auth user gone | R8 | new |
| T5 | `api/test/me-delete.test.js` | `deleteProfile` and `deleteAuthUser` for a uid with no profile and no Auth user resolve (the route cannot be called again after the Auth delete: the emulator then answers 401) | R8 | new |
| T6 | `api/test/me-delete.test.js` | a completion with `by: { uid: null, name: null }`, minutes 15 and `applied`, its `stats` month `{ B: 30 }`: B's `DELETE .../completions/:id` gives 204, the completion is gone, the chore is restored, the stats document is still exactly `{ minutes: { B: 30 } }` | R9 | new |

Existing tests to run again: the whole API suite, in particular `me.test.js`, `me-export.test.js`, `members-api.test.js`, `completions-api.test.js`, `photos-api.test.js` (auth middleware, me router, `removeMember`, `deleteCompletion`).

Commands: `npm --prefix api test` (the web is unchanged); `npm --prefix api run lint`. Manual check (TEST-8): `curl -X DELETE -H "Authorization: Bearer $(npm --prefix api run -s token -- <uid>)" -i http://localhost:3000/api/me` against the emulators answers 204, and the Emulator UI shows the user's profile and Auth user gone; added to `README.md` by task-doc-updates.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| TD-account-delete-api-1: History shows an empty name for an anonymized completion (`HistoryRow.vue` reads `by.name`); no code marker, the web is not touched | the UI is split off (scope) | `account-data-ui` ("Former member") |

Known issues for task-doc-updates: completions and stats minutes in households left earlier keep the name (scope, user's choice); an older ID token can recreate an empty profile with `PUT /api/me` for up to an hour (scope, accepted).

## Size

- Production code: about 160 changed lines in 7 files (`me.js` ~55, `households.js` ~35, `users.js` ~20, `invites.js` ~18, `photos.js` ~8, `auth.js` ~1, `app.js` ~2); new runtime dependencies: none
- Increment budget: fits

## Risks

- A failure between steps leaves a partial erase: every step is idempotent and the order keeps the profile and the Auth user until the households are done, so a retry (T4) finishes it.
- Storage objects of a sole household are deleted before Firestore: if Firestore then fails, the completions keep `photo` fields without objects until the retry; GET `/photo` already answers 404 for a missing object.
- The other members leave while the caller deletes a shared household: `removeMember` answers `conflict: "sole"` and the household is deleted whole (handled in `eraseFromHousehold`).
- `deleteFiles` or `recursiveDelete` on the Storage and Firestore emulators: both already work there (`replaceHousehold`; the photo tests); T2 covers the prefix delete.
- A user with many completions in a shared household: pages of 500, one round trip each; bounded by the household's history, acceptable for this app's size.

## Changes since the previous version

None (version 1).
