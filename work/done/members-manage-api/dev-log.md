---
task: members-manage-api
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: members-manage-api

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Profile unlink"

- Commit: `c2ea40b` feat(api): unlink a household from a profile in a transaction
- Changes: `api/src/db/users.js`: `unlinkHouseholdInTransaction(tx, projectId, uid, householdId, wasCurrent)` next to `linkHouseholdInTransaction`; `arrayRemove` of the household, `FieldValue.delete()` of `currentHouseholdId` only when `wasCurrent`.
- Decisions: the optional delete is a conditional spread, so one `tx.update` call covers both cases.
- Tests: none in this step (T1, T2, T5 in increment 6).
- Review focus: the comment states the caller's duty (existing profile only).
- Deviation from the plan: none.

## Increment 2: plan step "2. `removeMember`"

- Commit: `aaf87f3` feat(api): remove a member from a household in one transaction
- Changes: `api/src/db/households.js`: imports the unlink helper; new store method `removeMember(householdId, { uid, by })`, as the plan's snippet.
- Decisions: the heir is the first remaining ID in `memberIds` (`memberIds.find((id) => id !== uid)`), not the member after the owner; task-doc-updates should record it as a decision. The method comment states that the uid becomes a document ID or path only after `memberIds.includes` (SEC-9).
- Tests: none in this step (T1–T6 in increment 6).
- Review focus: check order (404, 403, 404 member, 409) on the snapshot; all reads (chores query, profile) before the first write (DATA-5); `FieldValue.delete()` on a `FieldPath` inside the variadic `tx.update` (the plan's open risk, confirmed by T1 in the emulator, so the fallback was not needed).
- Deviation from the plan: none.

## Increment 3: plan step "3. `ownerId` in `updateHousehold`" with the PATCH part of step 5

- Commit: `504ffb5` feat(api): transfer household ownership in the update transaction
- Changes: `api/src/db/households.js`: `updateHousehold(householdId, changes, by)` splits `ownerId` from the other fields, rechecks the owner on the snapshot (`{ forbidden: true }`), then membership (`{ notMember: true }`), writes `[field, value]` pairs with `FieldPath`s for the two roles only when pairs exist, and returns `{ household }`; the time zone branch reads `fields.timezone`. `api/src/routes/households.js`: PATCH passes `req.user.uid`, maps `forbidden` → 403, `notMember` → 400 `fields.ownerId`, else `result.household`.
- Decisions: the response's `members` is a shallow copy with each swapped entry copied (`{ ...members[id], role }`), so the snapshot data is not mutated (critique suggestion). The 403 message is the one `requireRole("owner")` sends, so a client sees one message for both checks.
- Tests: none in this step (T7, T8 in increment 6); the existing PATCH tests in `households-write.test.js` pass unchanged.
- Review focus: the order of the two checks (owner before membership); `{ ownerId: <current owner> }` alone writes nothing (`pairs` empty), which also avoids `tx.update` with no fields.
- Deviation from the plan: the PATCH route change of step 5 is in this commit, not in the route commit: the store's return shape changes here, and GIT-3 wants the tests to pass after every commit. No impact on scope or size.

## Increment 4: plan step "4. Parser"

- Commit: `266ae4b` feat(api): accept an owner in the household patch body
- Changes: `api/src/validation/households.js`: `MAX_UID_LENGTH` = 128; `checkOwnerId` (string of 1 to 128 characters, message "Must be a member of this household"); `parsePatchBody` reads `ownerId`, and the empty-body message becomes "Give a name, a time zone or an owner" for all three fields.
- Decisions: none.
- Tests: T8 (`ownerId: 5` → 400); the existing `{}` → 400 test passes unchanged (it does not check the message).
- Review focus: none special.
- Deviation from the plan: none.

## Increment 5: plan step "5. Routes" (the DELETE route)

- Commit: `87c84cd` feat(api): add the route to leave a household or remove a member
- Changes: `api/src/routes/households.js`: `DELETE /:householdId/members/:memberId` after the invite routes, with the plan's mapping (404, 403, 404 `Member not found`, 409, 204); no `router.param` for `memberId`; the comment names the status order and why `memberId` is not allow-listed (SEC-9).
- Decisions: none.
- Tests: T1–T6 (increment 6).
- Review focus: the D44 order, with `requireMember` as the `householdId` param handler.
- Deviation from the plan: none.

## Increment 6: plan step "6. Tests, then lint"

- Commit: `09ffc9c` test(api): cover leaving, removing and transferring household ownership
- Changes: `api/test/members-api.test.js`: new; own uids (`members-api-*`) and one household per test, seeded with the first member as owner and linked to each member's profile as the current household (with an extra unrelated ID, so the unlink is checked as a removal, not a reset).
- Decisions: the local `call` helper reads the body as text, since a 204 has none.
- Tests: T1 leave: 204, household without M, M's GET → 403, profile `householdIds` = the other ID and no `currentHouseholdId`, M's chore `assignee: null`, A's chore unchanged, completion and stats unchanged. T2 owner removes B: 204, B gone, B's profile unlinked. T3 non-owner removes C → 403, household unchanged. T4 `constructor` → 404 `Member not found`, unchanged. T5 owner leaves {A, B, C}: `ownerId` B, B owner, C member, A unlinked. T6 sole member → 409, household and profile unchanged. T7 PATCH `{ ownerId: B }` → 200, body and stored doc swapped, no `memberIds` in the body, A's next PATCH → 403. T8 `"nobody"` and `5` → 400 `fields.ownerId`, unchanged; own uid → 200 and the stored doc unchanged (critique suggestion).
- Review focus: T7's late PATCH reaches the 403 of `requireRole`, which reads the household after the transfer; the in-transaction 403 is a race guard that no sequential test reaches.
- Deviation from the plan: none.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 251 passed, 0 failed in 4 of 5 runs after the new test file; the first of them failed `history-api.test.js` (see Notes) |
| test: `npm --prefix web run test:unit -- --run` | 364 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

## Notes for testing

- No UI yet (the follow-up `members-manage-ui`): test with HTTP requests, for example a token from `npm --prefix api run token` against the seeded demo households, then `DELETE /api/households/<id>/members/<uid>` and `PATCH /api/households/<id>` with `{ "ownerId": "<uid>" }`.
- The heir of a leaving owner is the first remaining ID in `memberIds`.
- KI-household-switcher-1 is closed by this task. TD-digest-quiet-hours-F1 (the 119-character comment in `api/src/db/users.js`) was already fixed by household-switcher; task-doc-updates should close it.
- Known limitations for task-doc-updates (plan Risks): an heir or new owner can exceed `MAX_OWNED`; a chore edit racing a removal can assign a chore to the removed uid; invites survive a transfer or leave (`createdBy` may name a former owner).
- The first full run after adding `members-api.test.js` reported `test\history-api.test.js` as failed at file level (244 tests, 243 passed): none of its 8 tests reported, so the file most likely failed in `before` or at load; no error was printed. The cause is not identified; it did not recur in the next 4 runs. The file uses its own uids and households.
- Size: production code is 180 added and 14 removed lines in 4 files, against the plan's estimate of about 135; within the budget of 300.
