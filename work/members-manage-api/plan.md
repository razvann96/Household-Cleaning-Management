---
task: members-manage-api
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Leave a household, remove a member, transfer ownership (API)

## Summary

A new route, `DELETE /api/households/:householdId/members/:memberId`, lets a member leave a household or lets the owner remove another member. One new store method, `removeMember`, does all of it in one Firestore transaction: it removes the member from the household, makes the first remaining member owner when the owner leaves, sends their chores to the shared pool and unlinks the household from their profile. `PATCH /api/households/:householdId` also accepts `ownerId`: `updateHousehold` checks, inside its transaction, that the caller is still the owner and the new owner a member, then swaps the two roles. This closes KI-household-switcher-1.

## Context

- `api/src/db/households.js`: `addMemberInTransaction` writes `members.<uid>` with a `FieldPath` (the pattern to mirror). `updateHousehold` writes `changes` as one object and returns the household or `null`. `getMemberHousehold` checks `memberIds`. `MAX_CHORES` = 400.
- `api/src/db/users.js`: `readProfileInTransaction` and `linkHouseholdInTransaction` (the counterpart of the new unlink). `toProfile` resolves `currentHouseholdId` to the last of `householdIds` when the stored one is gone (D196), so deleting the field is enough for R5.
- `api/src/routes/households.js`: `requireMember` puts the household in `res.locals` (D44 order: 401, 404, 403). PATCH runs behind `requireRole("owner")`.
- `api/src/validation/households.js`: `parsePatchBody` requires `name` or `timezone`; `collect` drops `{}` checks.
- `api/test/households-write.test.js`: the PATCH test sends `{}` and expects 400. It stays unchanged (TEST-7).
- `firestore.rules` read `memberIds`, so the browser listeners of a removed member stop at once; no rules change.
- `docs/TECH_DEBT.md`: TD-digest-quiet-hours-F1 (rewrap a 119-character comment in `db/users.js`) is already fixed: household-switcher rewrapped it (`users.js:106-109`). `dev-log.md` notes it so task-doc-updates closes the entry; this task does not edit that comment.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/db/users.js` | modify | `unlinkHouseholdInTransaction` |
| 2 | `api/src/db/households.js` | modify | the `removeMember` store method; `ownerId` in `updateHousehold` |
| 3 | `api/src/validation/households.js` | modify | `parsePatchBody` accepts `ownerId` (type check only) |
| 4 | `api/src/routes/households.js` | modify | the `DELETE .../members/:memberId` route; the PATCH route maps the new store result |
| 5 | `api/test/members-api.test.js` | create | HTTP tests for R1 to R10 |

## Steps

### Step 1. Profile unlink (`db/users.js`)

Next to `linkHouseholdInTransaction`, add `unlinkHouseholdInTransaction(tx, projectId, uid, householdId, wasCurrent)`. It calls `tx.update` with `householdIds: FieldValue.arrayRemove(householdId)` and, when `wasCurrent` is true, `currentHouseholdId: FieldValue.delete()` (R5). The caller passes `profile.currentHouseholdId === householdId` and calls the helper only when the profile exists: `tx.update` on a missing document fails the whole transaction.

### Step 2. `removeMember` (`db/households.js`)

Add `removeMember(householdId, { uid, by })` to the store. `uid` is the member to remove; `by` is the caller from the token. All checks run on the transaction's snapshot, never on `res.locals`, and in D44 order. No write happens before every check has passed, and every read comes before the first write (DATA-5). The method returns one of these:

| Result | When |
| --- | --- |
| `null` | the household is gone (route: 404 `Household not found`) |
| `{ forbidden: true }` | `uid !== by` and `data.ownerId !== by` (R3) |
| `{ notMember: true }` | `!memberIds.includes(uid)` (R4). Never test `members[uid]`, which is truthy for a uid like `constructor`. |
| `{ conflict: "sole" }` | `memberIds.length === 1` (R8; only the sole member can reach it, by leaving) |
| `{ removed: true }` | after the writes |

R7 says "the next member in `memberIds`". Since R9 lets the owner sit anywhere in the list, the heir is defined here as the first remaining ID: `memberIds.find((id) => id !== uid)`.

```js
const assigned = ref.collection("chores").where("assignee", "==", uid).select().limit(MAX_CHORES);
return getDb(projectId).runTransaction(async (tx) => {
  const snapshot = await tx.get(ref);
  if (!snapshot.exists) return null;
  const { ownerId, memberIds = [] } = snapshot.data();
  if (uid !== by && ownerId !== by) return { forbidden: true };
  if (!memberIds.includes(uid)) return { notMember: true };
  if (memberIds.length === 1) return { conflict: "sole" };
  const chores = (await tx.get(assigned)).docs;            // reads first (DATA-5)
  const profile = await readProfileInTransaction(tx, projectId, uid);
  // FieldPaths, so a uid is never read as a dotted path (as in addMemberInTransaction).
  const updates = [new FieldPath("members", uid), FieldValue.delete(), "memberIds", FieldValue.arrayRemove(uid)];
  if (ownerId === uid) {
    const heir = memberIds.find((id) => id !== uid);       // R7: the first remaining member
    updates.push("ownerId", heir, new FieldPath("members", heir, "role"), "owner");
  }
  tx.update(ref, ...updates);
  for (const chore of chores) tx.update(chore.ref, { assignee: null });  // R6
  if (profile) unlinkHouseholdInTransaction(tx, projectId, uid, householdId, profile.currentHouseholdId === householdId);
  return { removed: true };
});
```

The method writes at most 400 chores plus 2 other documents, under the limit of 500 writes per transaction. The `assignee` equality query uses the automatic single-field index. Completions and stats are not touched (R6).

### Step 3. `ownerId` in `updateHousehold` (`db/households.js`)

The signature becomes `updateHousehold(householdId, changes, by)`, `by` being the caller's uid. The method now returns `null`, `{ forbidden: true }`, `{ notMember: true }` or `{ household }`, and its only caller, the PATCH route, changes with it (step 5). Inside the transaction, before the chore read:

1. Split `const { ownerId, ...fields } = changes`. A transfer is `ownerId !== undefined && ownerId !== data.ownerId`; the caller's own uid is therefore a no-op (R10).
2. For a transfer, when `data.ownerId !== by`, return `{ forbidden: true }` with nothing written: `requireRole` read `res.locals`, before the transaction, and the caller may have lost ownership since (DATA-5). This check comes before the membership check.
3. For a transfer to an ID that `memberIds` does not include, return `{ notMember: true }` with nothing written.
4. Build `[field, value]` pairs: `Object.entries(fields)`, then, for a transfer, `["ownerId", ownerId]`, `[new FieldPath("members", data.ownerId, "role"), "member"]` and `[new FieldPath("members", ownerId, "role"), "owner"]`. The snapshot's `ownerId` is demoted, not the caller (R9).
5. Write `tx.update(ref, ...pairs.flat())` only when pairs exist; `{ ownerId: <self> }` alone writes nothing. The time zone branch is unchanged but reads `fields.timezone`.
6. Return `{ household: toHousehold(id, { ...data, ...fields, ownerId: newOwner, members }) }`, where `members` copies `data.members` with the two roles swapped.

### Step 4. Parser (`validation/households.js`)

`parsePatchBody` reads `ownerId` too. With none of the three fields present, it answers `fields` for all three with the message "Give a name, a time zone or an owner", so `{}` still gets 400. `checkOwnerId(ownerId)` accepts a string of 1 to 128 characters (the Firebase uid length) and otherwise answers "Must be a member of this household" (API-5, SEC-9). Membership is checked in the store, on the transaction's snapshot.

### Step 5. Routes (`routes/households.js`)

- PATCH: pass `req.user.uid` as `by`; `result === null` → 404; `result.forbidden` → 403 `{ error: "Only the household owner can do this" }`; `result.notMember` → 400 `{ error: "Invalid household", fields: { ownerId: "Must be a member of this household" } }`; else `res.json(result.household)`.
- New route after the invite routes, with no `router.param` for `memberId`: a param 404 would answer before the 403 (D44). The comment above it names the order: 401, 404 and 403 (`requireMember`), 403 (not the owner), 404 (member), 409, and says that `memberId` is not allow-listed (SEC-9) because `removeMember` checks `memberIds.includes` before the uid becomes a path or document ID, so the profile read must stay after that check.

```js
router.delete("/:householdId/members/:memberId", async (req, res) => {
  const result = await householdStore.removeMember(req.params.householdId, {
    uid: req.params.memberId,
    by: req.user.uid,
  });
  if (!result) return res.status(404).json({ error: "Household not found" });
  if (result.forbidden) return res.status(403).json({ error: "Only the household owner can do this" });
  if (result.notMember) return res.status(404).json({ error: "Member not found" });
  if (result.conflict) return res.status(409).json({ error: "The only member cannot leave the household" });
  res.status(204).end();
});
```

### Step 6. Tests, then lint

Write `api/test/members-api.test.js` (below), with its own uids and households set up in `before`, in the style of `households-write.test.js` (TEST-2, TEST-4). Each test seeds its own household document, `{ name, timezone, ownerId, members, memberIds }` plus chores and stats. Run test and lint.

## Interfaces and data

| Method | Path | Request | Responses |
| --- | --- | --- | --- |
| DELETE | `/api/households/:householdId/members/:memberId` | none | 204; 401; 404 household; 403 not a member, or another member's uid from a non-owner; 404 `Member not found`; 409 sole member |
| PATCH | `/api/households/:householdId` | adds optional `ownerId` (a member uid) | 200 household (with `ownerId` and the swapped `members` roles); 400 `fields.ownerId` for a non-string or a non-member; otherwise as today |

Data: no new fields. Removing a member deletes `members.<uid>`, removes the uid from `memberIds` and the household ID from the user's `householdIds`, deletes `currentHouseholdId` when it was this household and sets `assignee: null` on the member's chores. An owner change writes `ownerId` and the two `role`s. No new dependency and no index change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/members-api.test.js` | Member M (current household = H) leaves: 204; H lacks M in `members` and `memberIds`; M's `GET /households/H` → 403; M's stored profile lacks H and has no `currentHouseholdId`; M's chore has `assignee: null`; the completion and the stats doc are unchanged | R1, R5, R6 | new |
| T2 | same | The owner removes B: 204; B is not a member and B's profile no longer lists H | R2, R5 | new |
| T3 | same | A non-owner sends another member's uid → 403, household unchanged | R3 | new |
| T4 | same | The owner sends an unknown uid (`constructor`) → 404, unchanged | R4 | new |
| T5 | same | Owner A leaves {A, B, C}: 204; `ownerId` B, `members.B.role` owner; A's profile is unlinked | R7 | new |
| T6 | same | The sole member leaves → 409, household and profile unchanged | R8 | new |
| T7 | same | PATCH `{ ownerId: B }` by A → 200; body and stored doc: `ownerId` B, B owner, A member; A's next PATCH → 403 | R9 | new |
| T8 | same | PATCH `{ ownerId: "nobody" }` → 400 with `fields.ownerId`, and `{ ownerId: 5 }` → 400; unchanged; `{ ownerId: <own uid> }` → 200, unchanged | R10 | new |
| — | `api/test/households-write.test.js`, all others | PATCH name, `{}` → 400, time zone; every existing test | regression | existing |

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint` (must report nothing).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| None | the API is complete; the UI is the separate follow-up `members-manage-ui` | — |

## Size

- Production code: about 135 changed lines in 4 files (store about 70, route about 25, parser about 15, users about 10); no new runtime dependency.
- Increment budget: fits.

## Risks

- `FieldValue.delete()` on a `FieldPath` inside a variadic `tx.update` is not yet checked in the emulator (scope assumption): T1 checks it. Fallback: write the recomputed `members` map and `memberIds` array from the snapshot, which the transaction makes safe.
- `MAX_OWNED` applies only when a household is created. R7 and R9 can give the heir an 11th owned household; enforcing the cap here would bring back the dead end the user rejected. Recorded for task-doc-updates as a known limitation.
- Chore create and edit check `assignee` against `res.locals` members, outside a transaction. An edit running at the same moment as a removal can assign a chore to the removed uid; that chore then stays out of every member's daily plan until someone reassigns it. Not fixed here; recorded as a known issue.
- PATCH's `requireRole` runs before the transaction and can be stale: owner A sending a leave (or a transfer to B) and a transfer to C at the same moment would let the second move ownership from B. The transaction rechecks `ownerId === by` on its snapshot (step 3), as `removeMember` does, so the late request gets 403 and writes nothing. Name and time zone changes keep today's pre-transaction check (unchanged behavior).
- The heir is the first remaining ID in `memberIds`, not the member after the owner (step 2); `dev-log.md` names this choice so task-doc-updates records it as a decision.
- Existing invites keep working after a transfer or a leave (out of scope); `createdBy` may name a former owner.

## Changes since the previous version

| Change | Answers |
| --- | --- |
| `updateHousehold` takes `by` and returns `{ forbidden: true }` when the snapshot's `ownerId` is not the caller, before the membership check; PATCH maps it to 403; Risks bullet rewritten | C1 |
| Rewrap of the `users.js` comment dropped (already done); `dev-log.md` notes TD-digest-quiet-hours-F1 as fixed | C2 |
| Route comment on SEC-9; heir choice named in `dev-log.md` | suggestions |
