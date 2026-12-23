---
task: member-name-refresh
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Refresh a member's name in their households

## Summary

`upsertProfile` (the store behind `PUT /api/me`) also rewrites `members[uid].name` in each household of the existing profile's `householdIds` that still lists the caller in `memberIds` and holds a different name, inside the same transaction (DATA-5, DATA-8). A new in-transaction helper in the households store does the reads and writes, so the users store never touches the households collection (DATA-1). The name follows the join rule `name ?? email`. This closes TD-auth-api-F1. No route, validation or web change.

## Context

- `api/src/db/users.js:99` (`upsertProfile`): one transaction, reads the profile, then `tx.update` or `tx.set`; `name` is `req.user.name` (`null` without a name claim, `middleware/auth.js:29`).
- `api/src/db/households.js:55` (`addMemberInTransaction`): the pattern for in-transaction helpers; `FieldPath("members", uid)` so a uid is never a dotted path.
- `api/src/db/households.js:249`: membership is `memberIds.includes(uid)`, never `members[uid]`.
- `api/src/routes/invites.js:47`, `api/src/routes/households.js:184`: the join rule `name ?? email`.
- `api/src/db/households.js` already imports from `users.js`; this task adds the reverse import (see Risks).
- `docs/TECH_DEBT.md` TD-auth-api-F1: points to this task; no `TODO(TD-auth-api-F1)` marker exists in code.
- `api/src/db/households.js:17,19`: `MAX_OWNED` caps only households owned (by `ownerId`), `MAX_MEMBERS` only members per household (`db/invites.js:179`); nothing caps how many households a user joins, so `householdIds` is unbounded.
- `api/test/me.test.js`, `api/test/members-api.test.js:62` (`seed`): the test setup and household fixture shape (`ownerId`, `members`, `memberIds`).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/db/households.js` | modify | export `refreshMemberNameInTransaction` |
| 2 | `api/src/db/users.js` | modify | call it from `upsertProfile` for an existing profile |
| 3 | `api/test/me-member-name.test.js` | create | T1–T3 |

## Steps

### Step 1. The households helper

In `api/src/db/households.js`, after `addMemberInTransaction`, add an exported async helper. It reads every listed household with one `tx.getAll` (all reads before any write; `getAll` needs at least one reference), then updates only the name field through a `FieldPath`, so `role` and the other members stay untouched. It relies on the join, leave and remove flows always writing `members[uid]` with `role` together with `memberIds`, so a listed member always has an entry to rename. It skips a missing household (an update of a missing document would fail the whole sign-in), a household whose `memberIds` no longer holds the uid (R3: no entry is created) and one whose stored name already equals the new one (R4).

```javascript
// For the users store (DATA-1, DATA-8): the caller's name in each listed household that still lists
// them, reads before writes. Missing and stale households and equal names are not written (R3, R4).
export async function refreshMemberNameInTransaction(tx, projectId, uid, householdIds, name) {
  if (householdIds.length === 0) {
    return;
  }
  const snapshots = await tx.getAll(
    ...householdIds.map((id) => householdRef(projectId, id)),
  );
  const path = new FieldPath("members", uid, "name");
  for (const snapshot of snapshots) {
    if (
      snapshot.exists &&
      (snapshot.get("memberIds") ?? []).includes(uid) &&
      snapshot.get(path) !== name
    ) {
      tx.update(snapshot.ref, path, name);
    }
  }
}
```

### Step 2. Call it from `upsertProfile`

In `api/src/db/users.js`, import the helper from `./households.js`. In the existing-profile branch, before `tx.update(ref, fresh)` (Firestore requires every read of a transaction before its first write), call it with the stored `householdIds` and the join-rule name. A new profile has no households, so that branch is unchanged. Update the method comment: it also refreshes the copies (DATA-8).

```javascript
if (snapshot.exists) {
  // The join rule (routes/invites.js): the token's name, else its e-mail (R2).
  await refreshMemberNameInTransaction(
    tx, projectId, uid, snapshot.get("householdIds") ?? [], name ?? email,
  );
  tx.update(ref, fresh);
  …
}
```

`displayName` in the profile stays `name` (possibly `null`); only the household copy uses the fallback, as at join time.

## Interfaces and data

- `PUT /api/me`: request and responses unchanged. New side effect: `households/{id}.members[uid].name` follows the token for each household the caller still belongs to.
- New store-internal export: `refreshMemberNameInTransaction(tx, projectId, uid, householdIds, name)` in `api/src/db/households.js`.
- Data model, configuration, dependencies: unchanged.

## Tests

New file `api/test/me-member-name.test.js`, with its own uids and household IDs (TEST-4). Setup: `createTestUser`, a profile written directly with `householdIds`, households written directly in the `members-api.test.js` shape (another member as owner where useful), the token from `idTokenFor`, `PUT` to `/api/me`. Renames go through `getAuthClient(PID).updateUser`.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/me-member-name.test.js` | Caller is owner of H1 and member of H2 under the old name, and their profile also lists H3 (caller not in `memberIds`) and a deleted household ID. After a rename and `PUT /api/me` (200): H1 and H2 `members[uid]` deep-equal `{ name: new, role }` with the old role, the other member's entry is unchanged; H3's `members` deep-equals its seeded map (no caller entry); no error from the missing household | R1, R3 | new |
| T2 | same | Auth user's `displayName` removed with `updateUser(uid, { displayName: null })`, so the token from `idTokenFor` has no `name` claim (if the emulator keeps one, delete the property instead); after `PUT /api/me`, `members[uid].name` in the household equals the e-mail | R2 | new |
| T3 | same | Household already holds the current name; its `updateTime` before and after `PUT /api/me` is equal | R4 | new |
| — | `api/test/me.test.js` | `PUT /api/me` create and refresh without households (no `getAll` with zero references) | R1 | existing |
| — | `api/test/members-api.test.js`, `invites-api.test.js`, `households-write.test.js` | join, leave and remove flows still pass alongside the new import | — | existing |

Commands: `npm --prefix api test` and `npm --prefix api run lint` (both must pass and report nothing). The web part is untouched; the full `test` and `lint` commands from `AGENTS.md` are run once at the end.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

TD-auth-api-F1 is resolved by this task (recorded by task-doc-updates).

## Size

- Production code: about 30 changed lines in 2 files; new runtime dependencies: none
- Increment budget: fits

## Risks

- Import cycle `users.js` ↔ `households.js`: both only export function declarations and top-level constants, and neither calls the other's exports at module load, so ES module live bindings resolve at call time. Mitigation: the existing suites (T rows above) load both modules through `app.js`; if lint or a test reports the cycle, move the call site, not the collection access.
- Every sign-in now reads one household per `householdIds` entry (memberships plus stale entries) with one `getAll`, and can conflict with a concurrent household write (Firestore retries the transaction). No membership cap exists (Context), so the count is unbounded; each household is small (members map ≤ `MAX_MEMBERS`), so realistic counts stay far within the transaction limits (10 MiB, 270 s). This task adds no cap (no requirement asks for one); task-doc-updates records the unbounded read as a known limitation, with a membership cap as a follow-up.
- A deleted household still in `householdIds` must not break sign-in: guarded by `snapshot.exists` and covered by T1.

## Changes since the previous version

| Change | Answers | Section |
| --- | --- | --- |
| Read bound corrected: no 10-household membership cap exists; the read is one `getAll` of `householdIds.length` small documents, unbounded, recorded as a known limitation and follow-up, no cap added | C1 | Context, Risks |
| T2 notes how the emulator drops the `name` claim | suggestion | Tests |
| Step 1 states the helper relies on `members[uid]` always existing for a listed member | suggestion | Steps |
